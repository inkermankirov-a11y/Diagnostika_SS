"""Audit intake access for all supported plans using a temporary account database.
No production accounts, real email or real CAPTCHA are used.
"""
import json, os, pathlib, runpy, tempfile, threading, time, urllib.request, urllib.error, uuid

with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(ACCOUNT_DATA=tmp, TURNSTILE_SITE_KEY="test", TURNSTILE_SECRET_KEY="test")
    m=runpy.run_path(str(pathlib.Path(__file__).with_name("service.py")))
    g=m["Handler"].intake.__globals__
    g["captcha"]=lambda token, action="account": token=="test" and action=="intake"
    db=m["db"]
    now=int(time.time())
    accounts={}
    plans=("trial","standard","hcs","vip","permanent")
    with db() as c:
        for name, role in [(p,"specialist") for p in plans]+[("admin","admin")]:
            uid=m["create_user"](c,name+"@example.invalid","test-password-1234",role)
            accounts[name]=uid
            c.execute("UPDATE users SET onboarding_required=0, first_name=?, last_name='Synthetic',access_plan=?,trial_expires=?,subscription_expires=? WHERE id=?",
                      (name,"permanent" if name=="admin" else name,now+86400,now+86400,uid))
            if name=="trial":
                c.execute("UPDATE users SET limits=?,trial_policy=2 WHERE id=?",(json.dumps(m["TRIAL_LIMITS"]),uid))
            c.execute("INSERT INTO sessions VALUES(?,?,?)",(m["digest"](name),uid,now+86400))
    server=m["Server"](("127.0.0.1",0),m["Handler"])
    threading.Thread(target=server.serve_forever,daemon=True).start()
    def call(path, body=None, cookie="", expected=200):
        req=urllib.request.Request("http://127.0.0.1:"+str(server.server_port)+"/account/api/intake-"+path,
          data=None if body is None else json.dumps(body).encode(),headers={"Content-Type":"application/json","Origin":m["ORIGIN"],"Cookie":"__Host-zabvenye_account="+cookie})
        try:
            with urllib.request.urlopen(req,timeout=10) as r:status=r.status;d=json.load(r)
        except urllib.error.HTTPError as r:status=r.code;d=json.load(r)
        assert status==expected,(path,cookie,status,expected,d)
        return d
    try:
        call("forms",expected=401)
        call("forms",{"action":"create","definition":m["default_intake"]()},expected=401)
        sent=[]
        g["send_mail"]=lambda address,subject,body,html_body=None:sent.append((address,subject,body,html_body))
        tokens={}
        for plan in plans:
            listing=call("forms",cookie=plan)
            assert len(listing["forms"])==1
            url=listing["forms"][0]["url"]
            token=url.split("#")[1]
            tokens[plan]=token
            info={"token":token,"action":"info","preview":True}
            for session in ("",plan,"invalid-session"):
                assert call("public",info,session)["adminPreview"] is False
            assert call("public",info,"admin")["adminPreview"] is True
            assert call("public",{"token":token,"action":"info"},"admin")["adminPreview"] is False
            assert call("public",{"token":token,"action":"info","preview":True,"role":"admin","adminPreview":True},plan)["adminPreview"] is False
            form=call("public",{"token":token,"action":"info"})["form"]
            values={"firstName":"Client "+plan,"contactMethod":"Telegram","contact":"@synthetic","request":"Synthetic request"}
            body={"token":token,"submissionId":str(uuid.uuid4()),"consent":True,"consentVersion":"intake-v2","captcha":"test","revision":form["revision"],"values":values}
            call("public",{**body,"values":{**values,"firstName":""}},expected=400)
            call("public",{**body,"consent":False},expected=400)
            call("public",{**body,"captcha":"invalid"},expected=400)
            call("public",body)
            own=call("inbox",cookie=plan)["submissions"]
            assert len(own)==1 and own[0]["profile"]["name"]=="Client "+plan
            assert call("inbox",cookie="admin")["submissions"]==[]
            for other in plans:
                if other==plan:continue
                assert not any(x["externalId"]==body["submissionId"] for x in call("inbox",cookie=other)["submissions"])
            g["send_next_intake"]()
            assert sent[-1][0]==plan+"@example.invalid" and "Synthetic request" in sent[-1][3]
            call("ack",{"id":body["submissionId"],"owner":listing["owner"]},plan)
            assert call("inbox",cookie=plan)["submissions"]==[]
            print("PASS:",plan,"normal access, no preview bypass, validation, routing, email, acknowledgement")
        assert len(set(tokens.values()))==len(plans)
        # Revoke the administrator's session, then test expired and disabled admin state.
        probe={"token":tokens["vip"],"action":"info","preview":True}
        with db() as c:c.execute("UPDATE sessions SET expires=? WHERE user_id=?",(now-1,accounts["admin"]))
        assert call("public",probe,"admin")["adminPreview"] is False
        with db() as c:
            c.execute("UPDATE sessions SET expires=? WHERE user_id=?",(now+86400,accounts["admin"]))
            c.execute("UPDATE users SET enabled=0 WHERE id=?",(accounts["admin"],))
        assert call("public",probe,"admin")["adminPreview"] is False
        with db() as c:
            c.execute("UPDATE users SET enabled=1 WHERE id=?",(accounts["admin"],))
            c.execute("DELETE FROM sessions WHERE user_id=?",(accounts["admin"],))
        assert call("public",probe,"admin")["adminPreview"] is False
        print("PASS: expired, disabled and revoked administrator sessions cannot bypass validation")
        for plan,field in (("trial","trial_expires"),("standard","subscription_expires"),("hcs","subscription_expires")):
            with db() as c:c.execute("UPDATE users SET "+field+"=? WHERE id=?",(now-1,accounts[plan]))
            call("forms",cookie=plan,expected=403)
            call("public",{"token":tokens[plan],"action":"info"},expected=403)
            print("PASS: expired "+plan+" denied")
        with db() as c:c.execute("UPDATE users SET enabled=0 WHERE id=?",(accounts["vip"],))
        call("forms",cookie="vip",expected=401)
        call("public",{"token":tokens["vip"],"action":"info"},expected=404)
        with db() as c:
            limits=json.loads(c.execute("SELECT limits FROM users WHERE id=?",(accounts["permanent"],)).fetchone()[0]);limits["forms"]=False
            c.execute("UPDATE users SET limits=? WHERE id=?",(json.dumps(limits),accounts["permanent"]))
        call("forms",cookie="permanent",expected=403)
        call("public",{"token":tokens["permanent"],"action":"info"},expected=403)
        print("PASS: blocked specialist and disabled forms module denied")
    finally:
        server.shutdown();server.server_close()
