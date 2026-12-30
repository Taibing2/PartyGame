'use strict';
// These files are source fragments in one lexical scope. Keep private decks out of the browser bundle.
const fs=require('node:fs'), path=require('node:path');
const local=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const source=(...names)=>names.map(name=>local('lib/'+name+'.js')).join('\n');
const common=source('common');
const visuals=source('canvas','curl','film','glance','catalog');
const rules=Function(`"use strict";
let memory={};
const recall=(key,d)=>memory[key]??d,remember=(key,v)=>memory[key]=v;
${common}
${source('deck')}
${visuals}
${source('ballots','draw','chain')}
return {use:b=>{memory=b},seq,shuffle,pick,tally,Film,Ice,Glance,Deck,PenSet,Relay,
        voteDeck,voteRound,classmates,ids:catalog.map(c=>c[0])}`)();

// The browser and the server-side replay judge run identical challenge definitions.
const flashSource=local('flash.js').replace('/* RULES */',()=>common+source('glance'));
const startFlash=Function('"use strict";\n'+flashSource+'\nreturn startFlash')();
const css=local('base.css');
const js=['"use strict";',common,source('storage','deck'),visuals,flashSource,
          local('client.js'),local('recess.js'),local('emoji.js')].join('\n');
new Function(js); // Parse before accepting connections, without executing the browser code.
module.exports={rules,js,css,startFlash,local};
