package iq;

import com.google.gson.*;
import jakarta.servlet.http.*;
import org.apache.catalina.startup.Tomcat;
import java.io.*;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

public class App extends HttpServlet {
    private static final long serialVersionUID=1L;
    static final Gson gson=new Gson();
    static final Map<String,Session> sessions=new ConcurrentHashMap<>();
    record Session(String email,long until){}
    static String env(String key,String fallback){return System.getenv().getOrDefault(key,fallback);}
    static Connection db() throws SQLException {
        return DriverManager.getConnection(env("DB_URL","jdbc:mysql://localhost:3306/acessiq"),
            env("DB_USER","acessiq"),env("DB_PASSWORD",""));
    }
    static PreparedStatement query(Connection c,String sql,Object... args) throws SQLException {
        var q=c.prepareStatement(sql);
        for(int i=0;i<args.length;i++) q.setObject(i+1,args[i]);
        return q;
    }
    static String hash(String password,String salt) throws Exception {
        var key=new PBEKeySpec(password.toCharArray(),Base64.getDecoder().decode(salt),210000,256);
        return salt+":"+Base64.getEncoder().encodeToString(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(key).getEncoded());
    }
    static void create(Connection c,String email,String password,boolean admin) throws Exception {
        if(!email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")||email.length()>190||password.length()<10||password.length()>128)
            throw new IllegalArgumentException("Use a valid email and a password of 10 to 128 characters.");
        byte[] bytes=new byte[16];
        new SecureRandom().nextBytes(bytes);
        try(var q=query(c,"INSERT INTO accounts(email,secret,admin) VALUES(?,?,?)",email,
                hash(password,Base64.getEncoder().encodeToString(bytes)),admin)){q.executeUpdate();}
        catch(SQLIntegrityConstraintViolationException e){throw new IllegalArgumentException("Email already registered.");}
    }
    static String value(JsonObject body,String name){return body.has(name)?body.get(name).getAsString().trim():"";}
    static Object api(HttpServletRequest x,HttpServletResponse response,String op,JsonObject body) throws Exception {
        String token=Arrays.stream(x.getHeader("Cookie")==null?new String[0]:
            x.getHeader("Cookie").split("; *")).filter(s->s.startsWith("sid="))
            .map(s->s.substring(4)).findFirst().orElse("");
        long now=System.currentTimeMillis();
        sessions.values().removeIf(s->s.until()<now);
        try(Connection c=db()){
            if(op.equals("login")||op.equals("register")){
                String email=value(body,"email").toLowerCase(Locale.ROOT);
                String password=body.get("password").getAsString();
                if(op.equals("register")) create(c,email,password,false);
                var row=query(c,"SELECT secret FROM accounts WHERE email=? AND enabled=TRUE",email).executeQuery();
                if(!row.next()||!MessageDigest.isEqual(row.getString(1).getBytes(),hash(password,row.getString(1).split(":")[0]).getBytes()))
                    throw new IllegalArgumentException("Check your credentials or account status.");
                sessions.remove(token);
                String id=UUID.randomUUID().toString();
                sessions.put(id,new Session(email,now+28800000));
                response.addHeader("Set-Cookie","sid="+id+"; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800");
                return true;
            }
            if(op.equals("logout")){sessions.remove(token);return true;}
            Session session=sessions.get(token);
            if(session==null) throw new SecurityException();
            String user=session.email();
            var account=query(c,"SELECT admin FROM accounts WHERE email=? AND enabled=TRUE",user).executeQuery();
            if(!account.next()) throw new SecurityException();
            boolean admin=account.getBoolean(1);
            if(op.equals("home")){
                var list=new ArrayList<Object>();
                var rows=query(c,"SELECT id,target,created_ms,score,failed FROM audits WHERE owner_email=? ORDER BY created_ms DESC",user).executeQuery();
                while(rows.next()) list.add(Map.of("id",rows.getString(1),"target",rows.getString(2),"time",rows.getLong(3),"score",rows.getInt(4),"failed",rows.getInt(5)));
                return Map.of("email",user,"admin",admin,"audits",list,"ai",!env("OLLAMA_MODEL","").isBlank());
            }
            if(admin&&op.equals("users")){
                var list=new ArrayList<Object>();
                var rows=query(c,"SELECT email,enabled,admin,(SELECT COUNT(*) FROM audits WHERE owner_email=email) FROM accounts ORDER BY email").executeQuery();
                while(rows.next()) list.add(Map.of("email",rows.getString(1),"enabled",rows.getBoolean(2),"admin",rows.getBoolean(3),"count",rows.getInt(4)));
                return list;
            }
            if(admin&&op.equals("toggle")){
                String email=value(body,"email");
                query(c,"UPDATE accounts SET enabled=NOT enabled WHERE email=? AND admin=FALSE",email).executeUpdate();
                sessions.values().removeIf(s->s.email().equalsIgnoreCase(email));
                return true;
            }
            if(op.equals("scan")){
                String target=value(body,"target");
                String source=null;
                if(body.has("source")){
                    source=body.get("source").getAsString();
                    if(!target.matches("(File|Paste) · .{1,160}") || source.isBlank() ||
                       source.getBytes(StandardCharsets.UTF_8).length>1048576 || source.indexOf(0)>=0)
                        throw new IllegalArgumentException("Supply UTF-8 HTML up to 1 MiB and a short name.");
                    JsonObject payload=new JsonObject();
                    payload.addProperty("html",source);
                    payload.addProperty("path",value(body,"path"));
                    if(body.has("styles")){
                        var styles=body.getAsJsonObject("styles");
                        int size=0;
                        for(var style:styles.entrySet()){
                            size+=style.getValue().getAsString().getBytes(StandardCharsets.UTF_8).length;
                            if(size>1048576)throw new IllegalArgumentException("CSS exceeds 1 MiB.");
                        }
                        payload.add("styles",styles);
                    }
                    source=payload.toString();
                }
                JsonObject report=Auditor.scan(target,source);
                String id=UUID.randomUUID().toString();
                query(c,"INSERT INTO audits(id,owner_email,target,created_ms,score,failed,report) VALUES(?,?,?,?,?,?,?)",
                    id,user,target,now,report.get("score").getAsInt(),report.getAsJsonArray("issues").size(),report.toString()).executeUpdate();
                return id;
            }
            String id=value(body,"id");
            if(op.equals("delete")) return query(c,"DELETE FROM audits WHERE id=? AND owner_email=?",id,user).executeUpdate();
            var row=query(c,"SELECT report FROM audits WHERE id=? AND owner_email=?",id,user).executeQuery();
            if(!row.next()) throw new IllegalArgumentException("Audit unavailable.");
            String original=row.getString(1);
            var report=JsonParser.parseString(original).getAsJsonObject();
            if(op.equals("report")) return report;
            var issue=report.getAsJsonArray("issues").get(body.get("index").getAsInt()).getAsJsonObject();
            if(op.equals("fix")) issue.addProperty("done",!issue.get("done").getAsBoolean());
            else if(op.equals("ask")){
                try{issue.addProperty("ai",Auditor.explain(issue));}
                catch(Exception e){throw new IllegalArgumentException("AI unavailable. Check Ollama and the configured model. Built-in advice is still available.");}
            } else throw new IllegalArgumentException("Unknown operation.");
            if(query(c,"UPDATE audits SET report=? WHERE id=? AND owner_email=? AND report=?",report.toString(),id,user,original).executeUpdate()!=1)
                throw new IllegalArgumentException("Report changed. Please reopen it.");
            return report;
        }
    }
    static void send(HttpServletRequest x,HttpServletResponse response,int status,String type,byte[] data)throws IOException{
        
        response.setHeader("Content-Type",type+"; charset=utf-8");
        response.setHeader("Cache-Control","no-store");
        response.setHeader("Content-Security-Policy","default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
        response.setHeader("X-Content-Type-Options","nosniff");
        response.setStatus(status); response.setContentLength(data.length);
        try(var out=response.getOutputStream()){out.write(data);}
    }
    @Override protected void service(HttpServletRequest x,HttpServletResponse response)throws IOException{
        String path=x.getRequestURI();
        int status=200; Object result;
        try{
            var files=Map.of("/","text/html","/app.js","text/javascript","/style.css","text/css","/orbit.svg","image/svg+xml");
            if(files.containsKey(path)){
                try(var in=App.class.getResourceAsStream("/public"+(path.equals("/")?"/index.html":path))){
                    send(x,response,200,files.get(path),in.readAllBytes());return;
                }
            }
            if(!path.startsWith("/api/")||!x.getMethod().equals("POST")||!"1".equals(x.getHeader("X-Audit")))
                throw new IllegalArgumentException("Invalid request.");
            int limit=path.equals("/api/scan")? 13000000 : 16384;
            byte[] payload=x.getInputStream().readNBytes(limit+1);
            if(payload.length>limit)throw new IllegalArgumentException("Request too large.");
            var body=JsonParser.parseString(new String(payload,StandardCharsets.UTF_8)).getAsJsonObject();
            result=api(x,response,path.substring(5),body);
        }catch(SecurityException e){status=401;result="Sign in to continue.";}
        catch(IllegalArgumentException e){status=400;result=e.getMessage();}
        catch(Exception e){e.printStackTrace();status=500;result="Request failed. Check the Java console.";}
        send(x,response,status,"application/json",gson.toJson(result).getBytes(StandardCharsets.UTF_8));
    }
    public static void main(String[] args)throws Exception{
        try(var c=db();var in=App.class.getResourceAsStream("/schema.sql")){
            for(String sql:new String(in.readAllBytes(),StandardCharsets.UTF_8).split(";"))
                if(!sql.isBlank()) c.createStatement().execute(sql);
            String admin=env("ADMIN_EMAIL","").trim().toLowerCase(Locale.ROOT);
            if(!admin.isBlank()&&!query(c,"SELECT email FROM accounts WHERE admin=TRUE").executeQuery().next())
                create(c,admin,env("ADMIN_PASSWORD",""),true);
        }
        Tomcat server=new Tomcat();
        server.setBaseDir(new File("build/tomcat").getAbsolutePath());
        int port=Integer.parseInt(env("PORT","8080"));
        server.setPort(port);
        server.getConnector().setProperty("address","0.0.0.0");
        var context=server.addContext("",new File("build").getAbsolutePath());
        Tomcat.addServlet(context,"AcessIQ",new App());
        context.addServletMappingDecoded("/","AcessIQ");
        server.start();
        System.out.println("AcessIQ ready on port "+port);
        server.getServer().await();
    }
}
