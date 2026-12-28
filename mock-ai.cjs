// Test double only. Run on an isolated test machine without Ollama.
require('node:http').createServer((req,res)=>{
  let body='';
  req.on('data',chunk=>body+=chunk);
  req.on('end',()=>{
    const input=JSON.parse(body);
    if(req.url!='/api/generate'||!input.prompt.includes('Element:')||input.stream!==false){
      res.writeHead(400);res.end();return;
    }
    res.end(JSON.stringify({response:'Mock suggestion: <button>Pay</button>'}));
  });
}).listen(11434,'127.0.0.1');
