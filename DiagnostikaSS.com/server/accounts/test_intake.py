"""Native intake integration: real local HTTP and SQLite, mocked CAPTCHA and SMTP."""
import os, tempfile, runpy, pathlib, time, threading, json, urllib.request, urllib.error, uuid
with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(ACCOUNT_DATA=tmp,TURNSTILE_SITE_KEY="test",TURNSTILE_SECRET_KEY="test")
    m=runpy.run_path(str(pathlib.Path(__file__).with_name("service.py")))
    g=m["Handler"].intake.__globals__
    g["captcha"]=lambda token,action="account":token=="test" and action=="intake"
    db=m["db"]
    with db() as c:
        u=m["create_user"](c,"one@example.invalid","test-password-1234","specialist")
        v=m["create_user"](c,"two@example.invalid","test-password-1234","specialist")
        admin=m["create_user"](c,"admin@example.invalid","test-password-1234","admin")
        for uid,t in ((u,"one"),(v,"two"),(admin,"admin")):
            c.execute("UPDATE users SET onboarding_required=0,first_name='Test',last_name='Specialist',access_plan='permanent' WHERE id=?",(uid,))
            c.execute("INSERT INTO sessions VALUES(?,?,?)",(m["digest"](t),uid,int(time.time())+3600))
        owner=m["ids"](c,u)["specialist"]
        other=m["ids"](c,v)["specialist"]
    server=m["Server"](("127.0.0.1",0),m["Handler"])
    threading.Thread(target=server.serve_forever,daemon=True).start()
    def call(path,body=None,cookie="",expected=200):
        req=urllib.request.Request("http://127.0.0.1:"+str(server.server_port)+"/account/api/intake-"+path,
          data=None if body is None else json.dumps(body).encode(),headers={"Content-Type":"application/json","Origin":m["ORIGIN"],"Cookie":"__Host-zabvenye_account="+cookie})
        try:
            with urllib.request.urlopen(req,timeout=10) as r:status=r.status;d=json.load(r)
        except urllib.error.HTTPError as r:status=r.code;d=json.load(r)
        assert status==expected,(path,status,expected,d)
        return d
    try:
        for asset in ("f","intake","intake.js","intake.css","mascot-guide.webp","mascot-pricing.webp"):
            with urllib.request.urlopen("http://127.0.0.1:"+str(server.server_port)+"/account/"+asset) as r:
                assert r.status==200
                if asset in ("f","intake"):
                    assert "img-src 'self'" in r.headers["Content-Security-Policy"]
                    page=r.read().decode()
                    assert 'mascot' not in page and 'id="formTitle"' in page and 'id="questionSteps"' in page
                elif asset.endswith(".webp"):assert r.read(4)==b"RIFF"
        call("link",{},expected=401)
        link=call("link",{},"one")["url"]
        assert call("link",{},"one")["url"]==link
        assert call("link",{},"two")["url"]!=link
        assert "/account/f#" in link
        token=link.split("#")[1]
        assert len(token)==16
        with db() as c:legacy=c.execute("SELECT token FROM intake_links WHERE user_id=?",(u,)).fetchone()[0]
        assert len(legacy)==43
        assert call("public",{"token":legacy,"action":"info"})["name"]=="Test Specialist"
        call("public",{"token":"x"*16,"action":"info"},expected=404)
        assert call("public",{"token":token,"action":"info"})["name"]=="Test Specialist"
        # Only a valid administrator session can skip client validation in preview.
        preview_info={"token":token,"action":"info","preview":True}
        assert call("public",preview_info)["adminPreview"] is False
        assert call("public",preview_info,"one")["adminPreview"] is False
        assert call("public",preview_info,"two")["adminPreview"] is False
        assert call("public",preview_info,"admin")["adminPreview"] is True
        assert call("public",{"token":token,"action":"info"},"admin")["adminPreview"] is False
        ident=str(uuid.uuid4())
        body={"token":token,"submissionId":ident,"consent":True,"consentVersion":"intake-v2","captcha":"test","firstName":"Synthetic","lastName":"Client","contactMethod":"Telegram","contact":"@synthetic","request":"SYNTHETIC_SECRET_MARKER"}
        call("public",{**body,"preview":True,"captcha":"bad"},"admin",400)
        call("public",{**body,"preview":True,"firstName":""},"admin",400)
        call("public",{**body,"captcha":"bad"},expected=400)
        call("public",{**body,"consent":False},expected=400)
        call("public",{**body,"consentVersion":"intake-v1"},expected=400)
        call("public",body)
        call("public",body)
        call("inbox",expected=401)
        assert call("inbox",cookie="two")["submissions"]==[]
        inbox=call("inbox",cookie="one")
        assert inbox["owner"]==owner and len(inbox["submissions"])==1
        assert inbox["submissions"][0]["profile"]["name"]=="Synthetic Client" and inbox["submissions"][0]["profile"]["nameIsDefault"] is False
        assert inbox["submissions"][0]["profile"]["telegram"]=="@synthetic"
        assert inbox["submissions"][0]["answers"]["С чем вам хотелось бы разобраться?"]=="SYNTHETIC_SECRET_MARKER"
        with db() as c:
            for table in ("intake_queue","intake_mail"):
                row=c.execute("SELECT payload FROM "+table).fetchone()[0]
                assert row.startswith("v1:") and "SYNTHETIC_SECRET_MARKER" not in row
            assert c.execute("SELECT email_requested FROM account_notifications WHERE id=?",("intake-"+ident,)).fetchone()[0]==0
        call("ack",{"id":ident,"owner":owner},"two",403)
        call("ack",{"id":ident,"owner":other},"two")
        assert len(call("inbox",cookie="one")["submissions"])==1
        call("ack",{"id":ident,"owner":owner},"one")
        call("public",body)
        assert call("inbox",cookie="one")["submissions"]==[]
        sent=[]
        g["send_mail"]=lambda address,subject,body,html_body=None:sent.append((address,subject,body,html_body))
        g["send_next_intake"]()
        assert len(sent)==1 and sent[0][0]=="one@example.invalid" and "SYNTHETIC_SECRET_MARKER" in sent[0][2]
        assert "SYNTHETIC_SECRET_MARKER" in sent[0][3]
        assert "01. Контактные данные" in sent[0][3] and "04. Предпочтения" in sent[0][3]
        assert "Не указано" in sent[0][3] and "Открыть ZABVENYE" in sent[0][3]
        assert "Получено:" in sent[0][3]
        plain,html=m["intake_email"]({"Имя":"<img src=x onerror=alert(1)>","Дополнительные сведения":"Строка 1\nСтрока 2"})
        assert "<img src=x" not in html and "&lt;img" in html and "Строка 1<br>Строка 2" in html
        assert "<img src=x" in plain and "Не указано" in plain
        g["send_next_intake"]();assert len(sent)==1
        ident2=str(uuid.uuid4())
        call("public",{**body,"submissionId":ident2,"token":call("link",{},"two")["url"].split("#")[1]})
        assert call("inbox",cookie="one")["submissions"]==[]
        assert call("inbox",cookie="two")["submissions"][0]["externalId"]==ident2
        with db() as c:
            assert c.execute("SELECT count(*) FROM intake_mail").fetchone()[0]==1
            assert c.execute("SELECT email_requested FROM account_notifications WHERE id=?",("intake-"+ident2,)).fetchone()[0]==0
        g["send_next_intake"]()
        assert len(sent)==2 and sent[1][0]=="two@example.invalid"
        # Existing links continue to point to the default template.
        first=call("forms",cookie="one")
        second=call("forms",cookie="two")
        assert first["owner"]==owner and second["owner"]==other
        assert first["forms"][0]["id"]=="default" and first["forms"][0]["url"]==link
        qid="q_"+"a"*32
        definition={"title":"Повторная консультация","intro":"Как вы себя чувствуете?","invite":"Заполните новую анкету","questions":[{"id":qid,"label":"Что изменилось?","type":"textarea","step":2,"required":True,"options":[]}]}
        new=call("forms",{"action":"create","definition":definition},"one")["form"]
        assert new["url"]!=link and len(call("forms",cookie="one")["forms"])==2 and len(call("forms",cookie="two")["forms"])==1
        newtoken=new["url"].split("#")[1]
        info=call("public",{"token":newtoken,"action":"info"})["form"]
        assert info["title"]==definition["title"] and len(info["questions"])==4
        call("forms",{"action":"save","id":new["id"],"revision":1,"definition":definition},"two",404)
        call("forms",{"action":"create","definition":{**definition,"questions":[{**definition["questions"][0],"id":"consent"}]}},"one",400)
        call("forms",{"action":"create","definition":{**definition,"questions":[{**definition["questions"][0],"label":"Имя"}]}},"one",400)
        custom={"token":newtoken,"submissionId":str(uuid.uuid4()),"consent":True,"consentVersion":"intake-v2","captcha":"test","revision":1,"values":{"firstName":"Новый","contactMethod":"Telegram","contact":"@synthetic",qid:"Стало спокойнее"}}
        call("public",{**custom,"values":{**custom["values"],qid:""}},expected=400)
        call("public",{**custom,"values":{**custom["values"],"unknown":"bad"}},expected=400)
        call("public",custom)
        queued=call("inbox",cookie="one")["submissions"][0]
        assert queued["formTitle"]==definition["title"] and queued["answers"]["Что изменилось?"]=="Стало спокойнее"
        assert not any(x["externalId"]==custom["submissionId"] for x in call("inbox",cookie="two")["submissions"])
        changed={**definition,"title":"Новое название","questions":[{**definition["questions"][0],"label":"Как изменилось состояние?"}]}
        saved=call("forms",{"action":"save","id":new["id"],"revision":1,"definition":changed},"one")["form"]
        assert saved["revision"]==2 and saved["url"]==new["url"]
        call("forms",{"action":"save","id":new["id"],"revision":1,"definition":definition},"one",409)
        call("public",{**custom,"submissionId":str(uuid.uuid4())},expected=409)
        assert call("inbox",cookie="one")["submissions"][0]["answers"]==queued["answers"]
        g["send_next_intake"]()
        assert len(sent)==3 and sent[2][0]=="one@example.invalid" and "Повторная консультация" in sent[2][3]
        assert "Что изменилось?" in sent[2][3] and "С чем вам хотелось бы разобраться?" not in sent[2][3]
        call("forms",{"action":"archive","id":new["id"],"revision":2},"two",404)
        call("forms",{"action":"archive","id":new["id"],"revision":2},"one")
        call("public",{"token":newtoken,"action":"info"},expected=404)
        assert len(call("forms",cookie="one")["forms"])==1 and call("inbox",cookie="one")["submissions"][0]["externalId"]==custom["submissionId"]
        # Old saved templates must show the exact same questions in editor and public form.
        original=call("forms",cookie="two")["forms"][0]
        assert original["questionSchema"]==2
        old_token=original["url"].split("#")[1]
        visible=call("public",{"token":old_token,"action":"info"})["form"]["questions"]
        assert len(original["questions"])==13 and original["questions"]==visible
        assert original["questions"][0]["id"]=="firstName"
        assert original["questions"][0]["required"] is True
        assert all(not q["hidden"] for q in original["questions"])
        definition={**original,"questions":[{**q} for q in original["questions"]]}
        hidden_ids={"firstName","contactMethod","contact","request","lastName"}
        for q in definition["questions"]:
            if q["id"] in hidden_ids:q["hidden"]=True
            if q["id"]=="city":q["label"]="Ваш город"
        saved=call("forms",{"action":"save","id":"default","revision":original["revision"],"definition":definition},"two")["form"]
        assert saved["url"]==original["url"] and len(saved["questions"])==13
        assert {q["id"] for q in saved["questions"] if q["hidden"]}==hidden_ids
        assert next(q for q in saved["questions"] if q["id"]=="firstName")["required"]
        public=call("public",{"token":old_token,"action":"info"})["form"]
        assert {q["id"] for q in public["questions"]}=={q["id"] for q in saved["questions"]}-hidden_ids
        assert not any(q["hidden"] for q in public["questions"])
        masked={"token":old_token,"submissionId":str(uuid.uuid4()),"consent":True,"consentVersion":"intake-v2","captcha":"test","revision":saved["revision"],"values":{"city":"Тестовый город"}}
        call("public",{**masked,"values":{**masked["values"],"firstName":"injected"}},expected=400)
        call("public",masked)
        masked_row=next(x for x in call("inbox",cookie="two")["submissions"] if x["externalId"]==masked["submissionId"])
        assert masked_row["profile"]["name"]=="Новый клиент" and masked_row["profile"]["nameIsDefault"] is True
        assert masked_row["profile"]["city"]=="Тестовый город" and masked_row["profile"]["contactMethod"]==""
        assert masked_row["answers"]["Ваш город"]=="Тестовый город"
        for label in ("Имя","Фамилия","Как удобнее связаться?","Контакт для связи","С чем вам хотелось бы разобраться?"):
            assert label not in masked_row["answers"]
        g["send_next_intake"]()
        assert len(sent)==4 and sent[-1][0]=="two@example.invalid"
        assert "Ваш город" in sent[-1][3] and "С чем вам хотелось бы разобраться?" not in sent[-1][3]
        # Unhide without losing original required flag; rename and make first name optional.
        restored={**saved,"questions":[{**q,"hidden":False} if q["id"]=="firstName" else q for q in saved["questions"]]}
        name=next(q for q in restored["questions"] if q["id"]=="firstName")
        name["label"]="Как к вам обращаться?"
        reopened=call("forms",{"action":"save","id":"default","revision":saved["revision"],"definition":restored},"two")["form"]
        call("public",{**masked,"submissionId":str(uuid.uuid4()),"revision":reopened["revision"]},expected=400)
        name["required"]=False
        optional=call("forms",{"action":"save","id":"default","revision":reopened["revision"],"definition":restored},"two")["form"]
        assert next(q for q in optional["questions"] if q["id"]=="firstName")["required"] is False
        assert next(q for q in call("public",{"token":old_token,"action":"info"})["form"]["questions"] if q["id"]=="firstName")["label"]=="Как к вам обращаться?"
        call("public",{**masked,"submissionId":str(uuid.uuid4()),"revision":optional["revision"]})
        # Fully hidden forms are invalid; older clients cannot overwrite v2 definitions.
        call("forms",{"action":"save","id":"default","revision":optional["revision"],"definition":{**optional,"questions":[{**q,"hidden":True} for q in optional["questions"]]}},"two",400)
        call("forms",{"action":"save","id":"default","revision":optional["revision"],"definition":m["default_intake"]()},"two",409)
        # Editing the second specialist's template did not change historical answers or first specialist.
        assert next(x for x in call("inbox",cookie="two")["submissions"] if x["externalId"]==masked["submissionId"])["answers"]==masked_row["answers"]
        assert len(call("forms",cookie="one")["forms"][0]["questions"])==13
        print("PASS: all editor fields, hide/show, optional name, immutable answers, email filtering, legacy links and owner isolation")
    finally:server.shutdown();server.server_close()
