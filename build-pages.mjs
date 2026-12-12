import {writeFileSync} from "node:fs";
import {page,guide,icon} from "./site.js";
import {manifest,base,opportunities} from "./direct.js";
const tag="?src=website";
writeFileSync("icon.svg",icon+"\n");
writeFileSync('index.html',page("",true)+"\n");
writeFileSync("contact.json",JSON.stringify(manifest(tag),null,2)+"\n");
writeFileSync("opportunities.json",JSON.stringify({opportunities,contact:base+"/contact.json"+tag},null,2)+"\n");
writeFileSync("llms.txt",guide(tag));
