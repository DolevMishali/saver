// Optional Gemini Live transport. The host supplies a short-lived authenticated
// client and a 16 kHz PCM source. Neither raw audio nor keys go into storage.
(() => {
  const edits = ['add','remove','quantity'];
  const declarations = [...edits, 'compare','prepareShare'].map(name => ({
    name, description: {add:'Add a grocery',remove:'Remove one named grocery',quantity:'Set absolute unit count',compare:'Show price comparison',prepareShare:'Preview a list for approval, never send'}[name],
    ...(edits.includes(name) && {parameters:{type:'OBJECT', properties:{
      item:{type:'STRING', description:'Single product name in Hebrew, without quantity'},
      quantity:{type:'INTEGER', description:'Whole units from 1 to 99'}
    }, required:name === 'quantity' ? ['item','quantity'] : ['item']}})
  }));
  function controller(actions) {
    const seen = new Set();
    function dispatch(call) {
      const {name,id,args={}} = call;
      if (!id || !declarations.some(d => d.name === name)) return 'invalid';
      if (seen.has(id)) return 'duplicate';
      if (edits.includes(name)) {
        if (typeof args.item !== 'string' || !args.item.trim() || args.item.length > 100 || /[,\n]/.test(args.item)) return 'invalid';
        if (name === 'quantity' || args.quantity != null) {
          if (!Number.isInteger(args.quantity) || args.quantity < 1 || args.quantity > 99) return 'invalid';
        }
      }
      seen.add(id);
      return actions[name](args) === false ? 'needs_input' : 'ok';
    }
    async function start({client,model,microphone,state}) {
      let session, active = true, release;
      const stop = () => {
        if (!active) return;
        active = false;
        release?.();
        session?.close();
        state(false);
      };
      try {
        session = await client.live.connect({model,config:{
          responseModalities:['AUDIO'],tools:[{functionDeclarations:declarations}],
          systemInstruction:'Use the provided tools only for explicit user requests. Never purchase or send anything. Ask for clarification if ambiguous.'
        },callbacks:{onclose:stop,onerror:stop,onmessage(message) {
          const calls = message.toolCall?.functionCalls;
          if (!active || !session || !calls?.length) return;
          const functionResponses = calls.map(call=>({id:call.id,name:call.name,response:{status:dispatch(call)}}));
          session.sendToolResponse({functionResponses});
        }}});
        if (!active) { session.close(); return stop; }
        release = await microphone(data=>{
          if (active) session.sendRealtimeInput({audio:{data,mimeType:'audio/pcm;rate=16000'}});
        });
        if (active) state(true); else release();
        return stop;
      } catch (error) { stop(); throw error; }
    }
    return {dispatch,start};
  }
  globalThis.Sal.live = controller;
})();
