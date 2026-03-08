// audio.js — Web Audio API sound effects (no files needed)
const Sounds={
  ctx:null,
  init(){if(!this.ctx)this.ctx=new(window.AudioContext||window.webkitAudioContext)();},

  // Success fanfare - ascending arpeggio
  success(){
    this.init();const c=this.ctx,t=c.currentTime;
    const notes=[523,659,784,1047]; // C5 E5 G5 C6
    notes.forEach((freq,i)=>{
      const o=c.createOscillator(),g=c.createGain();
      o.connect(g);g.connect(c.destination);
      o.type='sine';o.frequency.setValueAtTime(freq,t+i*0.1);
      g.gain.setValueAtTime(0,t+i*0.1);
      g.gain.linearRampToValueAtTime(0.3,t+i*0.1+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,t+i*0.1+0.4);
      o.start(t+i*0.1);o.stop(t+i*0.1+0.4);
    });
    // Sparkle
    setTimeout(()=>this.sparkle(),500);
  },

  // Sparkle high freq shimmer
  sparkle(){
    this.init();const c=this.ctx,t=c.currentTime;
    for(let i=0;i<6;i++){
      const o=c.createOscillator(),g=c.createGain();
      o.connect(g);g.connect(c.destination);
      o.type='sine';o.frequency.setValueAtTime(2000+Math.random()*2000,t+i*0.05);
      g.gain.setValueAtTime(0.15,t+i*0.05);
      g.gain.exponentialRampToValueAtTime(0.001,t+i*0.05+0.2);
      o.start(t+i*0.05);o.stop(t+i*0.05+0.2);
    }
  },

  // Click feedback
  click(){
    this.init();const c=this.ctx,t=c.currentTime;
    const o=c.createOscillator(),g=c.createGain();
    o.connect(g);g.connect(c.destination);
    o.type='sine';o.frequency.setValueAtTime(800,t);o.frequency.exponentialRampToValueAtTime(400,t+0.05);
    g.gain.setValueAtTime(0.1,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.08);
    o.start(t);o.stop(t+0.1);
  },

  // Step complete ping
  ping(){
    this.init();const c=this.ctx,t=c.currentTime;
    const o=c.createOscillator(),g=c.createGain();
    o.connect(g);g.connect(c.destination);
    o.type='sine';o.frequency.setValueAtTime(1200,t);
    g.gain.setValueAtTime(0.2,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.25);
    o.start(t);o.stop(t+0.3);
  },

  // Error buzz
  error(){
    this.init();const c=this.ctx,t=c.currentTime;
    const o=c.createOscillator(),g=c.createGain();
    o.connect(g);g.connect(c.destination);
    o.type='sawtooth';o.frequency.setValueAtTime(200,t);o.frequency.setValueAtTime(150,t+0.1);
    g.gain.setValueAtTime(0.15,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.3);
    o.start(t);o.stop(t+0.3);
  },

  // Connect wallet chime
  connect(){
    this.init();const c=this.ctx,t=c.currentTime;
    [[440,0],[554,0.1],[659,0.2]].forEach(([f,dt])=>{
      const o=c.createOscillator(),g=c.createGain();
      o.connect(g);g.connect(c.destination);
      o.type='triangle';o.frequency.setValueAtTime(f,t+dt);
      g.gain.setValueAtTime(0.2,t+dt);g.gain.exponentialRampToValueAtTime(0.001,t+dt+0.3);
      o.start(t+dt);o.stop(t+dt+0.35);
    });
  },
};
