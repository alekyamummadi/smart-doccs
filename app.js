/* Ledgerly demo: local OCR/text extraction and transparent invoice rules. */
(() => {
  "use strict";

  const fixtures = [
    { id:"INV-2024-088", vendor:"Northstar Office Supplies", number:"NS-08841", date:"2024-06-14", due:"2024-07-14", currency:"GBP", po:"PO-24018", subtotal:4200, tax:840, total:5040, confidence:96, status:"review", reason:"", description:"Standard office supplies order", lines:[{description:"A4 recycled paper (boxes)",qty:20,unit:85,total:1700},{description:"Printer toner cartridges",qty:10,unit:250,total:2500}], pages:2, dateLabel:"18 Jun 2024", kind:"clean", note:"Fields look clear and complete. All checks passed." },
    { id:"INV-2024-087", vendor:"Brightline Facilities Ltd", number:"BL-24091", date:"2024-06-12", due:"2024-07-12", currency:"GBP", po:"PO-23977", subtotal:3475, tax:695, total:4170, confidence:98, status:"review", reason:"", description:"Quarterly facilities maintenance", lines:[{description:"Facilities maintenance — Q2",qty:1,unit:3475,total:3475}], pages:1, dateLabel:"17 Jun 2024", kind:"duplicate", note:"A matching vendor and invoice number were found in payment history." },
    { id:"INV-2024-086", vendor:"Greenfield Catering Co.", number:"GF-1048O", date:"2024-06-10", due:"2024-07-10", currency:"GBP", po:"PO-23912", subtotal:2916, tax:583.2, total:3499.2, confidence:91, status:"review", reason:"", description:"Staff canteen supplies", lines:[{description:"Catering supplies — June",qty:12,unit:243,total:2916}], pages:1, dateLabel:"17 Jun 2024", kind:"near", note:"This may match invoice GF-10480 from the same supplier." },
    { id:"INV-2024-085", vendor:"Meridian Print & Post", number:"MP-77206", date:"2024-06-08", due:"2024-07-08", currency:"GBP", po:"PO-23846", subtotal:1560, tax:312, total:1992, confidence:97, status:"review", reason:"", description:"Community newsletter printing", lines:[{description:"Newsletter printing (5,000 copies)",qty:1,unit:1560,total:1560}], pages:2, dateLabel:"16 Jun 2024", kind:"math", note:"The line items do not add up to the stated subtotal." },
    { id:"INV-2024-084", vendor:"Oak & River Consulting", number:"OR-2024-16", date:"2024-06-05", due:"", currency:"GBP", po:"", subtotal:0, tax:0, total:0, confidence:42, status:"review", reason:"", description:"Scanned consulting invoice", lines:[{description:"Unclear — verify from original",qty:1,unit:0,total:0}], pages:3, dateLabel:"15 Jun 2024", kind:"blurry", note:"Several fields are missing or low confidence. Please check the scan." }
  ];
  const history = [
    {vendor:"Brightline Facilities Ltd",number:"BL-24091",date:"2024-05-12",total:4170,id:"PAID-2024-041"},
    {vendor:"Greenfield Catering Co.",number:"GF-10480",date:"2024-05-28",total:3500,id:"PAID-2024-036"},
    {vendor:"Northstar Office Supplies",number:"NS-08839",date:"2024-04-14",total:5040,id:"PAID-2024-021"}
  ];
  const state = {
    invoices: fixtures.map((item) => structuredClone(item)),
    currentId: fixtures[0].id,
    editMode: false,
    zoom: 100,
    uploadedFile: null,
    uploadedUrl: null,
    uploadedDocument: null,
    toastTimer: null
  };
  const $ = (selector) => document.querySelector(selector);
  const currencyFormat = (amount, currency="GBP") => {
    try { return new Intl.NumberFormat("en-GB",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(amount)||0); }
    catch { return `£${(Number(amount)||0).toFixed(2)}`; }
  };
  const current = () => state.invoices.find((invoice) => invoice.id === state.currentId);
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g,(char)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const dateDisplay = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}) : "Not provided";
  const toast = (message) => { const node=$("#toast"); node.textContent=message; node.classList.add("visible"); clearTimeout(state.toastTimer); state.toastTimer=setTimeout(()=>node.classList.remove("visible"),2600); };
  const hasValue = (value) => String(value ?? "").trim().length > 0;
  const normalize = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g,"");
  const nearNumber = (a,b) => {
    a=normalize(a); b=normalize(b);
    if(!a||!b) return false;
    if(a===b) return true;
    if(Math.abs(a.length-b.length)>1) return false;
    const dp=Array.from({length:a.length+1},(_,i)=>i);
    for(let j=1;j<=b.length;j++){let prev=dp[0];dp[0]=j;for(let i=1;i<=a.length;i++){const old=dp[i];dp[i]=Math.min(dp[i]+1,dp[i-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=old;}}
    return dp[a.length] <= 1;
  };
  const daysBetween = (a,b) => Math.abs((Date.parse(`${a}T00:00:00`)||0)-(Date.parse(`${b}T00:00:00`)||0))/86400000;
  const analyze = (invoice) => {
    const checks=[];
    const duplicate=history.find((old)=>normalize(old.vendor)===normalize(invoice.vendor)&&normalize(old.number)===normalize(invoice.number));
    const near= !duplicate && history.find((old)=>normalize(old.vendor)===normalize(invoice.vendor)&&Math.abs(Number(invoice.total)-old.total)<=Math.max(1,old.total*.01)&&(nearNumber(old.number,invoice.number)||daysBetween(old.date,invoice.date)<=30));
    if(duplicate) checks.push({type:"error",title:"Possible duplicate invoice",text:`Invoice ${duplicate.number} from this supplier is already on record (${duplicate.id}). Check before paying.`});
    else if(near) checks.push({type:"warning",title:"Possible near-duplicate",text:`Similar invoice ${near.number} from this supplier (${near.id}) has a comparable amount. Confirm these are different invoices.`});
    else checks.push({type:"pass",title:"Duplicate check",text:"No exact or likely duplicate found in the recorded invoices."});
    const lineSum=invoice.lines.reduce((sum,line)=>sum+(Number(line.total)||0),0);
    if(!invoice.lines.length||invoice.lines.some((line)=>/no line items confidently detected|unclear/i.test(line.description))) checks.push({type:"warning",title:"Line items need verification",text:"No readable line-item breakdown was confidently extracted. Check the original invoice and enter its lines."});
    else if(Math.abs(lineSum-(Number(invoice.subtotal)||0))>.02) checks.push({type:"error",title:"Line items do not add up",text:`Line items total ${currencyFormat(lineSum,invoice.currency)}; the stated subtotal is ${currencyFormat(invoice.subtotal,invoice.currency)}. Difference: ${currencyFormat(Math.abs(lineSum-(Number(invoice.subtotal)||0)),invoice.currency)}.`});
    else checks.push({type:"pass",title:"Line item total",text:"Line items add up to the stated subtotal (within £0.02 rounding tolerance)."});
    if(Math.abs((Number(invoice.subtotal)||0)+(Number(invoice.tax)||0)-(Number(invoice.total)||0))>.02) checks.push({type:"error",title:"Total does not match subtotal + tax",text:`Subtotal plus tax is ${currencyFormat((Number(invoice.subtotal)||0)+(Number(invoice.tax)||0),invoice.currency)}, but the stated total is ${currencyFormat(invoice.total,invoice.currency)}.`});
    else checks.push({type:"pass",title:"Subtotal + tax",text:"Subtotal and tax match the stated total (within £0.02 rounding tolerance)."});
    const missing=["vendor","number","date","due","total"].filter((key)=>!hasValue(invoice[key])||(key==="total"&&Number(invoice[key])<=0));
    if(missing.length) checks.push({type:"error",title:"Required details missing",text:`Please verify: ${missing.map((x)=>({vendor:"vendor name",number:"invoice number",date:"invoice date",due:"due date",total:"grand total"}[x])).join(", ")}.`});
    else checks.push({type:"pass",title:"Required details",text:"Vendor, invoice number, invoice date, due date, and total are present."});
    if(invoice.confidence<70) checks.push({type:"warning",title:"Low extraction confidence",text:`Only ${invoice.confidence}% confidence. The source may be blurry or difficult to read; verify every extracted field.`});
    else checks.push({type:"pass",title:"Readability",text:`Fields were read with ${invoice.confidence}% confidence. Still verify against the original.`});
    if(Number(invoice.total)>10000) checks.push({type:"warning",title:"High-value invoice",text:`The total exceeds the £10,000 review threshold. A second approver should confirm it.`});
    else checks.push({type:"pass",title:"Value policy",text:"The total is within the £10,000 single-invoice review threshold."});
    return checks;
  };
  const unresolvedFlags = (invoice) => analyze(invoice).filter((check)=>check.type==="error"||check.type==="warning");
  const derivedStatus = (invoice) => invoice.status==="approved"||invoice.status==="flagged" ? invoice.status : unresolvedFlags(invoice).length ? "review" : "safe";
  const invalidateDecision = (invoice) => {
    if(invoice.status==="approved"||invoice.status==="flagged"){
      invoice.status="review";
      invoice.reason="";
      toast("Invoice changed; the previous decision was cleared. Review it again.");
    }
  };

  function renderQueue(){
    const list=$("#queue-list");list.innerHTML="";
    state.invoices.forEach((invoice)=>{
      const status=derivedStatus(invoice);
      const card=document.createElement("button");card.className=`queue-card${invoice.id===state.currentId?" selected":""}`;card.type="button";card.dataset.id=invoice.id;
      const label=status==="safe"?"Safe to approve":status==="approved"?"Approved":status==="flagged"?"Flagged":"Needs a closer look";
      const kind=status==="safe"?"safe":status;
      card.innerHTML=`<div class="queue-card-top"><span class="queue-vendor">${escapeHtml(invoice.vendor||"Unidentified supplier")}</span><span class="queue-amount">${currencyFormat(invoice.total,invoice.currency)}</span></div><div class="queue-number">${escapeHtml(invoice.number||"No invoice number")} · ${escapeHtml(invoice.id)}</div><div class="queue-card-bottom"><span class="status-mini ${kind}">${status==="safe"?"✓":status==="approved"?"✓":status==="flagged"?"!":"●"} ${label}</span><span class="queue-date">${escapeHtml(invoice.dateLabel||"Just now")}</span></div>`;
      card.addEventListener("click",()=>selectInvoice(invoice.id));list.append(card);
    });
    $("#queue-total").textContent=String(state.invoices.length);
    const review=state.invoices.filter((i)=>derivedStatus(i)==="review");
    $("#nav-count").textContent=String(review.length);
    $("#metric-review").textContent=String(review.length);
    $("#metric-ready").textContent=String(Math.max(0,12+state.invoices.filter((i)=>derivedStatus(i)==="safe").length-fixtures.filter((i)=>derivedStatus(i)==="safe").length));
    $("#metric-total").textContent=currencyFormat(review.reduce((sum,i)=>sum+(Number(i.total)||0),0), "GBP").replace(".00","");
    document.querySelector(".metric-card:last-child .metric-note").textContent=`across ${review.filter((i)=>Number(i.total)>0).length} invoices`;
    $("#metric-duplicates").textContent=String(history.filter((h)=>state.invoices.some((i)=>unresolvedFlags(i).some((c)=>c.title.includes("duplicate"))&&normalize(i.vendor)===normalize(h.vendor))).length);
  }
  function selectInvoice(id){state.currentId=id;state.editMode=false;state.uploadedDocument=null;state.uploadedFile=null;if(state.uploadedUrl){URL.revokeObjectURL(state.uploadedUrl);state.uploadedUrl=null;}renderAll();}
  function renderBanner(invoice){
    const status=derivedStatus(invoice), banner=$("#status-banner"), flags=unresolvedFlags(invoice);
    banner.className=`status-banner ${status==="safe"?"safe":status}`;
    const content={
      review:["!","Needs a human look",`${flags.length} item${flags.length===1?" needs":"s need"} attention before approval.`],
      safe:["✓","Safe to approve","All configured checks passed. Please still verify the original document."],
      approved:["✓","Approved for payment",invoice.reason?`Decision recorded: ${invoice.reason}`:"This invoice was approved."],
      flagged:["!","Flagged for follow-up",invoice.reason?`Decision recorded: ${invoice.reason}`:"This invoice was flagged."]
    }[status];
    banner.innerHTML=`<span class="banner-icon">${content[0]}</span><div class="banner-text"><strong>${content[1]}</strong><span>${escapeHtml(content[2])}</span></div>`;
  }
  function renderFields(invoice){
    const fields=[["vendor","Vendor"],["number","Invoice number"],["date","Invoice date","date"],["due","Due date","date"],["currency","Currency"],["po","PO / reference"]];
    $("#field-grid").innerHTML=fields.map(([key,label,type])=>`<div class="field"><label for="field-${key}">${label}</label>${state.editMode?`<input id="field-${key}" data-field="${key}" type="${type||"text"}" value="${escapeHtml(invoice[key])}" aria-label="${label}">`:`<div class="field-value">${escapeHtml(key==="date"||key==="due"?dateDisplay(invoice[key]):invoice[key]||"Not provided")}</div>`}</div>`).join("");
    $("#field-grid").querySelectorAll("input").forEach((input)=>input.addEventListener("change",()=>{invalidateDecision(invoice);invoice[input.dataset.field]=input.value;refreshDynamic(invoice);}));
  }
  function renderLines(invoice){
    $("#line-count").textContent=String(invoice.lines.length);
    $("#line-items").innerHTML=invoice.lines.map((line,index)=>`<tr><td>${state.editMode?`<input data-line="${index}" data-key="description" value="${escapeHtml(line.description)}" aria-label="Line ${index+1} description">`:escapeHtml(line.description)}</td><td>${state.editMode?`<input data-line="${index}" data-key="qty" type="number" step="any" value="${line.qty}" aria-label="Line ${index+1} quantity">`:line.qty}</td><td>${state.editMode?`<input data-line="${index}" data-key="unit" type="number" step=".01" value="${line.unit}" aria-label="Line ${index+1} unit price">`:currencyFormat(line.unit,invoice.currency)}</td><td>${state.editMode?`<input data-line="${index}" data-key="total" type="number" step=".01" value="${line.total}" aria-label="Line ${index+1} total">`:currencyFormat(line.total,invoice.currency)}</td><td>${state.editMode?`<button class="line-remove" data-remove="${index}" aria-label="Remove line ${index+1}">×</button>`:""}</td></tr>`).join("");
    $("#line-items").querySelectorAll("input").forEach((input)=>input.addEventListener("change",()=>{invalidateDecision(invoice);const line=invoice.lines[Number(input.dataset.line)],key=input.dataset.key;line[key]=key==="description"?input.value:Number(input.value)||0;refreshDynamic(invoice);}));
    $("#line-items").querySelectorAll("[data-remove]").forEach((button)=>button.addEventListener("click",()=>{invalidateDecision(invoice);invoice.lines.splice(Number(button.dataset.remove),1);renderAll();}));
    const sum=invoice.lines.reduce((total,line)=>total+(Number(line.total)||0),0);
    $("#totals-box").innerHTML=`<div class="total-row"><span>Subtotal</span>${state.editMode?`<input class="total-edit" data-total="subtotal" type="number" step=".01" value="${invoice.subtotal}" aria-label="Subtotal">`:`<strong>${currencyFormat(invoice.subtotal,invoice.currency)}</strong>`}</div><div class="total-row"><span>Tax / VAT</span>${state.editMode?`<input class="total-edit" data-total="tax" type="number" step=".01" value="${invoice.tax}" aria-label="Tax">`:`<strong>${currencyFormat(invoice.tax,invoice.currency)}</strong>`}</div><div class="total-row grand"><span>Invoice total</span>${state.editMode?`<input class="total-edit" data-total="total" type="number" step=".01" value="${invoice.total}" aria-label="Invoice total">`:`<strong>${currencyFormat(invoice.total,invoice.currency)}</strong>`}</div>`;
    $("#totals-box").querySelectorAll("[data-total]").forEach((input)=>input.addEventListener("change",()=>{invalidateDecision(invoice);invoice[input.dataset.total]=Number(input.value)||0;refreshDynamic(invoice);}));
    if(state.editMode) $("#totals-box").querySelectorAll("input").forEach((input)=>{input.style.width="78px";input.style.border="1px solid #dce5df";input.style.borderRadius="4px";input.style.padding="4px";input.style.font="9px 'DM Sans',sans-serif";input.style.textAlign="right";});
  }
  function renderChecks(invoice){
    const checks=analyze(invoice);$("#check-count").textContent=String(checks.filter((c)=>c.type==="error"||c.type==="warning").length);
    $("#checks-list").innerHTML=checks.map((check)=>`<div class="check-row ${check.type}"><span class="check-symbol">${check.type==="pass"?"✓":check.type==="info"?"i":"!"}</span><div class="check-copy"><strong>${escapeHtml(check.title)}</strong><span>${escapeHtml(check.text)}</span></div></div>`).join("");
    $("#confidence-note").textContent=invoice.confidence<70?`Low confidence (${invoice.confidence}%). Check the original scan before using extracted details.`:`Extraction confidence: ${invoice.confidence}%. Confirm important fields against the original.`;
    $("#confidence-note").className=`confidence-note${invoice.confidence<70?" warning":""}`;
    $("#confidence-summary").innerHTML=`Overall confidence <strong>${invoice.confidence}%</strong>`;
  }
  function renderActions(invoice){
    const status=derivedStatus(invoice),actions=$("#review-actions");
    if(status==="approved"||status==="flagged"){actions.innerHTML=`<div class="decision-note">Decision saved in this browser${invoice.reason?` · ${escapeHtml(invoice.reason)}`:""}.</div>`;return;}
    const safe=status==="safe";
    actions.innerHTML=`<input class="override-reason" id="decision-reason" placeholder="${safe?"Optional note":"Reason required to override flags"}" aria-label="Reason for decision"><button class="action-button approve" id="approve-button"${!safe?"":" "}>${safe?"✓ Approve invoice":"✓ Approve anyway"}</button><button class="action-button flag" id="flag-button">⚑ Flag for follow-up</button>`;
    $("#approve-button").addEventListener("click",()=>decide("approved"));
    $("#flag-button").addEventListener("click",()=>decide("flagged"));
  }
  function renderDocument(invoice){
    const stage=$("#document-stage");
    if(state.uploadedDocument && state.uploadedUrl){
      if(state.uploadedFile.type.startsWith("image/"))stage.innerHTML=`<img src="${state.uploadedUrl}" alt="Uploaded invoice scan" style="transform:scale(${state.zoom/100})">`;
      else stage.innerHTML=`<iframe src="${state.uploadedUrl}" title="Uploaded invoice PDF" style="width:100%;height:100%"></iframe>`;
      $("#page-counter").textContent=state.uploadedFile.type==="application/pdf"?"PDF preview":"Image scan";
      return;
    }
    $("#page-counter").textContent=`Page 1 of ${invoice.pages}`;
    if(invoice.kind==="blurry"){stage.innerHTML=`<div class="paper" style="filter:blur(1.2px);opacity:.83"><div class="paper-brand">OAK & RIVER <span style="font-size:7px">CONSULTING</span></div><div class="paper-invoice-title">INVOICE</div><div class="paper-meta"><div><div class="paper-label">Invoice no.</div><div class="paper-value">OR-2024-16</div></div><div><div class="paper-label">Date</div><div class="paper-value">5 Jun 2024</div></div><div><div class="paper-label">Bill to</div><div class="paper-value">City Council</div></div><div><div class="paper-label">Due</div><div class="paper-value">[illegible]</div></div></div><div class="paper-rule"></div><table class="paper-table"><thead><tr><th>Description</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody><tr><td>Consulting services</td><td>?</td><td>—</td><td>—</td></tr></tbody></table><div class="paper-totals"><div class="paper-total-row grand"><span>Total due</span><span>[unclear]</span></div></div><div class="paper-footer">Thank you for your business.</div></div>`;return;}
    const docLines=invoice.lines.map((line)=>`<tr><td>${escapeHtml(line.description)}</td><td>${line.qty}</td><td>${currencyFormat(line.unit,invoice.currency)}</td><td>${currencyFormat(line.total,invoice.currency)}</td></tr>`).join("");
    stage.innerHTML=`<div class="paper" style="transform:scale(${state.zoom/100})"><div class="paper-brand">${escapeHtml(invoice.vendor.toUpperCase())}</div><div style="color:#909a94;font-size:7px;margin-top:4px">Supplier invoice · City Council</div><div class="paper-invoice-title">INVOICE</div><div class="paper-meta"><div><div class="paper-label">Invoice number</div><div class="paper-value">${escapeHtml(invoice.number)}</div></div><div><div class="paper-label">Invoice date</div><div class="paper-value">${dateDisplay(invoice.date)}</div></div><div><div class="paper-label">Bill to</div><div class="paper-value">City Council</div></div><div><div class="paper-label">Due date</div><div class="paper-value">${dateDisplay(invoice.due)}</div></div><div><div class="paper-label">Purchase order</div><div class="paper-value">${escapeHtml(invoice.po||"—")}</div></div><div><div class="paper-label">Currency</div><div class="paper-value">${escapeHtml(invoice.currency)}</div></div></div><div class="paper-rule"></div><table class="paper-table"><thead><tr><th>Description</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>${docLines}</tbody></table><div class="paper-totals"><div class="paper-total-row"><span>Subtotal</span><span>${currencyFormat(invoice.subtotal,invoice.currency)}</span></div><div class="paper-total-row"><span>Tax / VAT</span><span>${currencyFormat(invoice.tax,invoice.currency)}</span></div><div class="paper-total-row grand"><span>Total due</span><span>${currencyFormat(invoice.total,invoice.currency)}</span></div></div><div class="paper-footer">Payment terms: 30 days · Thank you for your business.</div></div>`;
  }
  function renderAll(){
    const invoice=current();if(!invoice)return;
    $("#invoice-id").textContent=invoice.number||invoice.id;$("#invoice-title").textContent=invoice.vendor||"Unidentified supplier";$("#invoice-subtitle").innerHTML=`Uploaded ${escapeHtml(invoice.dateLabel||"just now")} <span>·</span> ${state.uploadedFile?escapeHtml(state.uploadedFile.name):"PDF · "+invoice.pages+" page"+(invoice.pages===1?"":"s")}`;
    renderQueue();renderBanner(invoice);renderFields(invoice);renderLines(invoice);renderChecks(invoice);renderActions(invoice);renderDocument(invoice);
    $("#edit-toggle").innerHTML=state.editMode?"✓ <span>Done editing</span>":"✎ <span>Edit</span>";
    $("#edit-toggle").onclick=()=>{state.editMode=!state.editMode;renderAll();};
  }
  function refreshDynamic(invoice){renderQueue();renderBanner(invoice);renderChecks(invoice);renderActions(invoice);}
  function decide(decision){
    const invoice=current(),reason=$("#decision-reason").value.trim();
    if(decision==="approved"&&unresolvedFlags(invoice).length&&!reason){toast("Add a reason before overriding the review flags.");$("#decision-reason").focus();return;}
    if(decision==="flagged"&&!reason){toast("Please add a reason for follow-up.");$("#decision-reason").focus();return;}
    invoice.status=decision;invoice.reason=reason;renderAll();toast(decision==="approved"?"Invoice decision saved.":"Invoice flagged for follow-up.");
  }

  function parseAmount(text){
    if(!text)return 0;const clean=String(text).replace(/[£$€,]/g,"").trim();const value=Number(clean);return Number.isFinite(value)?value:0;
  }
  function extractFields(text,file){
    const source=text.replace(/\r/g,"\n");
    const grab=(patterns)=>{for(const pattern of patterns){const match=source.match(pattern);if(match&&match[1])return match[1].trim().replace(/\s{2,}/g," ");}return "";};
    const number=grab([/(?:invoice\s*(?:number|no\.?|#|id))\s*[:#-]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i,/\b(?:INV|INVOICE)[- ]?([A-Z0-9-]{3,})\b/i]);
    const totalRaw=grab([/\b(?:grand\s*total|total\s*due|amount\s*due|invoice\s*total|total)\b\s*[:\-]?\s*(?:(?:GBP|EUR|USD)\s*)?[£$€]?\s*([\d,]+(?:\.\d{1,2})?)/i]);
    const subtotalRaw=grab([/\bsub[\s-]?total\b\s*[:\-]?\s*(?:(?:GBP|EUR|USD)\s*)?[£$€]?\s*([\d,]+(?:\.\d{1,2})?)/i]);
    const taxRaw=grab([/\b(?:tax|vat)\b\s*(?:\(\s*[\d.]+%\s*\))?\s*[:\-]?\s*(?:(?:GBP|EUR|USD)\s*)?[£$€]?\s*([\d,]+(?:\.\d{1,2})?)/i]);
    const dates=Array.from(source.matchAll(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/g));
    const isoDates=Array.from(source.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g));
    const dateValues=[...dates.map((m)=>{let y=Number(m[3]);if(y<100)y+=2000;const a=Number(m[1]),b=Number(m[2]);return `${y}-${String(b>12?a:b).padStart(2,"0")}-${String(b>12?b:a).padStart(2,"0")}`;}),...isoDates.map((m)=>`${m[1]}-${m[2]}-${m[3]}`)];
    let vendor=grab([/(?:from|supplier|vendor)\s*[:\-]\s*([^\n]+)/i]);
    if(!vendor){vendor=source.split("\n").map((x)=>x.trim()).find((x)=>x.length>3&&!/invoice|bill to|date|total|tax|phone|www\.|@/i.test(x))||"";}
    const itemMatches=Array.from(source.matchAll(/^(.{3,45}?)\s{2,}(\d+(?:\.\d+)?)\s+([£$€]?\s*[\d,]+\.\d{2})\s+([£$€]?\s*[\d,]+\.\d{2})\s*$/gm));
    const lines=itemMatches.map((m)=>({description:m[1].trim(),qty:Number(m[2]),unit:parseAmount(m[3]),total:parseAmount(m[4])}));
    const currency=/€|EUR/i.test(source)?"EUR":/\$|USD/i.test(source)?"USD":"GBP";
    const total=parseAmount(totalRaw);
    const extracted={id:`UPLOAD-${Date.now()}`,vendor,number,date:dateValues[0]||"",due:dateValues[1]||"",currency,po:grab([/(?:purchase\s*order|PO(?:\s*(?:number|no\.?|#))?)\s*[:#-]?\s*([A-Z0-9-]+)/i]),subtotal:parseAmount(subtotalRaw),tax:parseAmount(taxRaw),total,confidence:Math.max(25,Math.min(89,Math.round((vendor?25:0)+(number?25:0)+(total?25:0)+(dateValues.length?15:0)+(lines.length?10:0)))),status:"review",reason:"",description:"Uploaded invoice",lines:lines.length?lines:[{description:"No line items confidently detected",qty:1,unit:total,total}],pages:1,dateLabel:new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}),kind:"uploaded",note:"Extracted locally from invoice text. Verify every field against the original.",fileName:file.name};
    if(extracted.subtotal===0&&lines.length)extracted.subtotal=lines.reduce((sum,line)=>sum+line.total,0);
    if(!extracted.total&&extracted.subtotal)extracted.total=extracted.subtotal+extracted.tax;
    if(!extracted.subtotal&&extracted.total)extracted.subtotal=Math.max(0,extracted.total-extracted.tax);
    return extracted;
  }
  async function getPdfText(file){
    if(!window.pdfjsLib)throw new Error("PDF text reader is still loading. Please wait a moment and try again.");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const bytes=await file.arrayBuffer();const pdf=await window.pdfjsLib.getDocument({data:bytes}).promise;let text="";
    for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const content=await page.getTextContent();text+=content.items.map((item)=>item.str).join(" ")+"\n";}
    if(!text.trim()){
      if(!window.Tesseract)throw new Error("This PDF has no text layer and the local OCR engine is still loading. Please wait and try again.");
      for(let i=1;i<=pdf.numPages;i++){
        const page=await pdf.getPage(i),viewport=page.getViewport({scale:1.6}),canvas=document.createElement("canvas");
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        const context=canvas.getContext("2d");
        if(!context)throw new Error("Could not prepare a PDF page for local OCR.");
        await page.render({canvasContext:context,viewport}).promise;
        const result=await window.Tesseract.recognize(canvas,"eng",{logger:(message)=>{if(message.status==="recognizing text")$("#confidence-summary").innerHTML=`Reading page ${i} <strong>${Math.round(message.progress*100)}%</strong>`;}});
        text+=result.data.text+"\n";canvas.width=0;canvas.height=0;
      }
    }
    return {text,pages:pdf.numPages};
  }
  async function getImageText(file){
    if(!window.Tesseract)throw new Error("Local OCR engine is still loading. Please wait a moment and try again.");
    const result=await window.Tesseract.recognize(file,"eng",{logger:(message)=>{if(message.status==="recognizing text")$("#confidence-summary").innerHTML=`Reading scan <strong>${Math.round(message.progress*100)}%</strong>`;}});
    return {text:result.data.text,confidence:Math.round(result.data.confidence)};
  }
  async function uploadFile(file){
    const allowed=["application/pdf","image/png","image/jpeg","image/webp"];
    if(!allowed.includes(file.type)){toast("Choose a PDF, PNG, JPEG, or WebP invoice.");return;}
    const uploadId=`UPLOAD-${Date.now()}`;
    const placeholder={id:uploadId,vendor:"Reading invoice…",number:"",date:"",due:"",currency:"GBP",po:"",subtotal:0,tax:0,total:0,confidence:0,status:"review",reason:"",description:"Uploaded invoice",lines:[],pages:1,dateLabel:"Just now",kind:"uploaded",note:"The file is processed in your browser. It is not sent to a server.",fileName:file.name};
    state.invoices.unshift(placeholder);state.currentId=uploadId;state.uploadedFile=file;state.uploadedDocument=true;state.uploadedUrl=URL.createObjectURL(file);renderAll();
    try{
      let output;
      if(file.type==="application/pdf")output=await getPdfText(file);
      else output=await getImageText(file);
      if(!output.text.trim())throw new Error("No readable text was found. The invoice may be a scanned PDF or an unclear image. Try a higher-quality scan or use the demo cases.");
      const parsed=extractFields(output.text,file);parsed.id=uploadId;parsed.pages=output.pages||1;parsed.confidence=output.confidence?Math.min(parsed.confidence,output.confidence):parsed.confidence;parsed.fileName=file.name;parsed.kind="uploaded";parsed.note="Extracted locally with OCR/text parsing. Verify all fields; this is not an AI model and may miss layout-specific details.";
      const index=state.invoices.findIndex((invoice)=>invoice.id===uploadId);state.invoices[index]=parsed;renderAll();toast("Invoice text extracted locally. Please verify the fields.");
    }catch(error){
      state.invoices=state.invoices.filter((invoice)=>invoice.id!==uploadId);state.currentId=fixtures[0].id;state.uploadedFile=null;state.uploadedDocument=null;if(state.uploadedUrl)URL.revokeObjectURL(state.uploadedUrl);state.uploadedUrl=null;renderAll();toast(error.message||"Invoice extraction failed.");
    }
  }
  function demoFor(kind){
    const invoice=state.invoices.find((item)=>item.kind===kind);
    if(invoice)selectInvoice(invoice.id);
  }
  $("#upload-trigger").addEventListener("click",()=>$("#file-input").click());
  $("#file-input").addEventListener("change",(event)=>{const file=event.target.files&&event.target.files[0];if(file)uploadFile(file);event.target.value="";});
  $("#add-line").addEventListener("click",()=>{const invoice=current();invalidateDecision(invoice);invoice.lines.push({description:"New line item",qty:1,unit:0,total:0});state.editMode=true;renderAll();});
  $("#zoom-in").addEventListener("click",()=>{state.zoom=Math.min(150,state.zoom+10);$("#zoom-label").textContent=`${state.zoom}%`;renderDocument(current());});
  $("#zoom-out").addEventListener("click",()=>{state.zoom=Math.max(70,state.zoom-10);$("#zoom-label").textContent=`${state.zoom}%`;renderDocument(current());});
  $("#download-button").addEventListener("click",()=>{if(state.uploadedUrl){const link=document.createElement("a");link.href=state.uploadedUrl;link.download=state.uploadedFile.name;link.click();}else toast("Demo invoices are sample previews, not downloadable files.");});
  $("#show-all").addEventListener("click",()=>toast("Showing all invoices in this demo queue."));
  $("#help-button").addEventListener("click",()=>toast("See README.md for checks, assumptions, and review guidance."));
  $("#file-input").addEventListener("dragover",(event)=>event.preventDefault());
  document.addEventListener("dragover",(event)=>{if(event.dataTransfer&&Array.from(event.dataTransfer.types).includes("Files"))event.preventDefault();});
  document.addEventListener("drop",(event)=>{if(event.dataTransfer&&event.dataTransfer.files.length){event.preventDefault();uploadFile(event.dataTransfer.files[0]);}});
  document.addEventListener("keydown",(event)=>{if(event.key==="Escape"&&state.editMode){state.editMode=false;renderAll();}});
  $("#queue-list").addEventListener("click",(event)=>{const card=event.target.closest("[data-id]");if(card)selectInvoice(card.dataset.id);});
  $("#filter-button")?.addEventListener("click",()=>{});
  $("#current-date").textContent=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  renderAll();
  window.ledgerlyDemo={demoFor,analyze,get invoices(){return state.invoices;}};
})();
