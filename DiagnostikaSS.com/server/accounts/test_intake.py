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
        for uid,t in ((u,"one"),(v,"two")):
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
                    assert 'id="mascotImage"' in page and 'id="stepHint"' in page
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
        ident=str(uuid.uuid4())
        body={"token":token,"submissionId":ident,"consent":True,"consentVersion":"intake-v2","captcha":"test","firstName":"Synthetic","lastName":"Client","contactMethod":"Telegram","contact":"@synthetic","request":"SYNTHETIC_SECRET_MARKER"}
        call("public",{**body,"captcha":"bad"},expected=400)
        call("public",{**body,"consent":False},expected=400)
        call("public",{**body,"consentVersion":"intake-v1"},expected=400)
        call("public",body)
        call("public",body)
        call("inbox",expected=401)
        assert call("inbox",cookie="two")["submissions"]==[]
        inbox=call("inbox",cookie="one")
        assert inbox["owner"]==owner and len(inbox["submissions"])==1
        assert inbox["submissions"][0]["profile"]["name"]=="Synthetic Client"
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
        print("PASS: intake ownership, CAPTCHA, consent, encrypted queue, deduplication, acknowledgement and email")
    finally:server.shutdown();server.server_close()
