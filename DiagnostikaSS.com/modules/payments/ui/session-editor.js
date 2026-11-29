'use strict';

(() => {
  const money=v=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(Number(v)||0);
  const dialogControllers=new Map();
  const uidPay=()=>crypto.randomUUID?crypto.randomUUID():'pay_'+Date.now()+'_'+Math.random().toString(16).slice(2);
  const ui=()=>window.DiagnostikaPaymentUIContext||null;
  const currentClient=()=>ui()?.currentClient?.()||null;
  const paymentWriter=()=>window.DiagnostikaPayments?.moduleAware===true?window.DiagnostikaPayments:null;
  const linkSessionRequest=(c,s,requestId,source)=>{
    if(!c||!s||!requestId||String(s.requestId||'')===String(requestId))return true;
    const api=window.DiagnostikaSessions?.moduleAware===true?window.DiagnostikaSessions:null;
    return !!api?.update?.(s.id,{requestId},{client:c,source,render:false});
  };
  const paymentOf=(c,r)=>paymentWriter()?.request?.(r?.id,c)||(r?.payment&&typeof r.payment==='object'?r.payment:null);
  const effectivePrice=p=>{
    const base=Math.max(0,Number(p?.sessionAmount)||0);
    const discount=Math.min(100,Math.max(0,Number(p?.sessionDiscount)||0));
    return Math.max(0,Math.round(base*(1-discount/100)*100)/100);
  };
  const sessionPay=(c,s)=>paymentWriter()?.session?.(s?.id,c)||(s?.payment&&typeof s.payment==='object'?s.payment:{paid:false,amount:0,receiptUrl:'',note:''});
  const today=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);};
  const fmtDate=v=>{if(!v)return '—';const p=String(v).slice(0,10).split('-');return p.length===3?`${p[2]}.${p[1]}.${p[0]}`:v;};
  const globalSessionNumber=(c,target)=>window.DiagnostikaSessions?.sessionNumber?.(c,target)||'—';
  const requestNumber=(c,r)=>window.DiagnostikaRequests?.requestNumber?.(c,r)||'—';

  function activeRequest(c){return ui()?.currentRequest?.(c)||null;}
  function requestById(c,id){return ui()?.requestById?.(c,id)||null;}
  function linkedRequest(c,s,preferredId){return requestById(c,preferredId)||requestById(c,sessionPay(c,s).requestId)||requestById(c,s?.requestId)||null;}
  function fallbackPriceRequest(c){
    const active=activeRequest(c);
    if(active&&effectivePrice(paymentOf(c,active))>=100)return active;
    const requests=ui()?.requestList?.(c)||[];
    return requests.find(r=>effectivePrice(paymentOf(c,r))>=100)||requests.find(r=>effectivePrice(paymentOf(c,r))>0)||null;
  }
  function configuredPriceForSession(c,s,preferredId){
    const own=linkedRequest(c,s,preferredId);
    const ownPrice=effectivePrice(paymentOf(c,own));
    if(ownPrice>=100)return ownPrice;
    const fallback=fallbackPriceRequest(c);
    const fallbackPrice=effectivePrice(paymentOf(c,fallback));
    if(fallbackPrice>=100)return fallbackPrice;
    return ownPrice>0?ownPrice:fallbackPrice;
  }
  function isClearlyBrokenLegacyAmount(saved,configured){
    return saved>0&&configured>0&&saved<configured/100;
  }
  function priceForSession(c,s,preferredId){
    const sp=sessionPay(c,s);
    const linked=linkedRequest(c,s,preferredId),p=paymentOf(c,linked);
    if(p?.mode==='parts'&&sp.paid)return Number(sp.amount)||0;
    const configured=configuredPriceForSession(c,s,preferredId);
    const saved=Number(sp.amount)||0;
    if(sp.manualAmount&&saved>0)return saved;
    if(sp.paid&&saved>0&&!isClearlyBrokenLegacyAmount(saved,configured))return saved;
    if(configured>0)return configured;
    return saved;
  }
  function installmentPaymentForSession(c,r,s){
    const p=paymentOf(c,r);
    if(!p||!s)return null;
    return p.payments.find(x=>x?.sessionId===s.id)||null;
  }

  const style=document.createElement('style');
  style.textContent=`
    .session-date-payment-wrap{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}
    .session-date-payment-wrap>input[type="date"]{width:100%;box-sizing:border-box}
    .session-editor-payment{display:flex;align-items:center;gap:6px;min-height:30px;position:relative;z-index:3;flex-wrap:wrap}
    .session-editor-payment-label{font-size:11px;font-weight:800;color:#475569}
    .session-editor-payment-receipt,.session-editor-installment-receipt{display:inline-flex;align-items:center;min-width:0}
    .session-editor-installment-receipt[hidden]{display:none!important}
    .session-editor-payment-state{min-height:28px!important;height:28px!important;padding:3px 9px!important;border-radius:8px!important;font-size:11px!important;font-weight:800!important;white-space:nowrap;pointer-events:auto!important;cursor:pointer!important;position:relative;z-index:4}
    .session-editor-payment-state.unpaid{background:linear-gradient(#ef6a6a,#d94d4d)!important;color:#fff!important;animation:none!important;box-shadow:none!important}
    .session-editor-payment-state.paid{background:linear-gradient(#42ad73,#248d58)!important;color:#fff!important;animation:none!important}
    .session-editor-payment-amount-wrap{display:flex;align-items:center;gap:5px}
    .session-editor-payment-amount-label{font-size:11px;font-weight:800;color:#475569}
    .session-editor-payment-amount{width:105px;height:28px;border:1px solid #b9c6d4;border-radius:7px;padding:0 8px;box-sizing:border-box;background:#fff;color:#243447;font-size:12px;font-weight:700}
    .session-editor-payment-amount.invalid{border-color:#dc2626!important;box-shadow:0 0 0 3px rgba(220,38,38,.12)!important;background:#fff7f7}
    .session-editor-payment-currency{font-size:12px;font-weight:800;color:#64748b}
    .session-pay-status.unpaid{animation:sessionPayPulse 1.2s ease-in-out infinite!important}
    @keyframes sessionPayPulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.08)}50%{box-shadow:0 0 0 5px rgba(220,38,38,.16)}}
    .session-payment-ledger{margin-top:12px;border:1px solid #dbe4ed;border-radius:9px;background:#fff;overflow:hidden}
    .session-payment-ledger-title{padding:9px 11px;font-size:12px;font-weight:800;color:#334155;background:#f1f5f9;border-bottom:1px solid #dbe4ed}
    .session-payment-ledger-row{display:grid;grid-template-columns:95px 1fr 125px;gap:10px;align-items:center;padding:8px 11px;border-top:1px solid #edf1f5;font-size:12px;color:#526174}
    .session-payment-ledger-row:first-of-type{border-top:0}
    .session-payment-ledger-row .ok{color:#197344;font-weight:800}
    .session-payment-ledger-row .request-note{display:block;margin-top:2px;color:#64748b;font-size:11px;font-weight:600}
    .session-payment-ledger-row strong{color:#26384b;text-align:right}
    .session-payment-ledger-empty{padding:10px 11px;color:#94a3b8;font-size:12px}
    @media(max-width:640px){.session-payment-ledger-row{grid-template-columns:88px 1fr}.session-payment-ledger-row strong{grid-column:2;text-align:left}.session-editor-payment{align-items:flex-start}.session-editor-payment-amount-wrap{width:100%}}
  `;
  document.head.appendChild(style);

  function refreshGlobalPaymentUi(){try{window.DiagnostikaPayments?.refresh?.();}catch(e){}try{window.DiagnostikaSessionPayments?.refresh?.();}catch(e){}}
  function applyButtonState(btn,c,s,preferredId){
    const sp=sessionPay(c,s),paid=!!sp.paid,amount=priceForSession(c,s,preferredId);
    btn.classList.toggle('paid',paid);btn.classList.toggle('unpaid',!paid);
    btn.textContent=paid?'✓ Оплачено':'Не оплачено';
    btn.title=paid?`Оплачено ${money(amount)} ₽. Нажми, чтобы снять оплату.`:`Нажми, чтобы отметить оплату.`;
  }
  function persistSessionPayment(c,s,preferredId,paid,dateValue){
    const sp=sessionPay(c,s),linked=linkedRequest(c,s,preferredId),linkedPayment=paymentOf(c,linked),amount=configuredPriceForSession(c,s,preferredId)||priceForSession(c,s,preferredId);
    if(linked?.id&&!linkSessionRequest(c,s,linked.id,'session-payment-session-link'))return false;
    const next={...sp,paid:!!paid,amount,manualAmount:false};
    if(linked?.id)next.requestId=linked.id;
    if(paid){
      next.paidAt=today();
      next.sessionDate=dateValue||s.date||today();
      next.priceSnapshot=true;
      next.baseAmount=Number(linkedPayment?.sessionAmount)||amount;
      next.discountSnapshot=Math.min(100,Math.max(0,Number(linkedPayment?.sessionDiscount)||0));
    }else{
      delete next.paidAt;delete next.sessionDate;delete next.priceSnapshot;delete next.baseAmount;delete next.discountSnapshot;
    }
    return !!paymentWriter()?.replaceSession?.(
      s.id,
      next,
      {client:c,source:'session-payment-editor-toggle'}
    );
  }
  function persistInstallmentSessionPayment(c,s,preferredId,paid,dateValue,amountValue){
    const sp=sessionPay(c,s),linked=linkedRequest(c,s,preferredId),p=paymentOf(c,linked);
    if(!linked||!p)return false;
    if(linked.id&&!linkSessionRequest(c,s,linked.id,'session-payment-installment-link'))return false;
    const existing=installmentPaymentForSession(c,linked,s);
    const beforeSession={...sp};
    if(paid){
      const amount=Math.max(0,Number(amountValue)||0);
      if(amount<=0)return false;
      const recordData={
        date:dateValue||existing?.date||today(),
        amount,
        note:existing?.note||`Оплата за сессию №${globalSessionNumber(c,s)}`,
        receiptUrl:existing?.receiptUrl||'',
        sessionId:s.id,
        source:'session'
      };
      const record=existing
        ? paymentWriter()?.updatePayment?.(linked.id,existing.id,recordData,{client:c,source:'session-installment-edit'})
        : paymentWriter()?.addPayment?.(linked.id,{id:uidPay(),...recordData},{client:c,source:'session-installment-add'});
      if(!record)return false;
      const next={...beforeSession,paid:true,amount,manualAmount:true,paidAt:today(),sessionDate:dateValue||s.date||today(),requestId:linked.id};
      if(!paymentWriter()?.replaceSession?.(s.id,next,{client:c,source:'session-installment-session-update'}))return false;
      return true;
    }
    if(existing&&!paymentWriter()?.removePayment?.(linked.id,existing.id,{client:c,source:'session-installment-remove'}))return false;
    const next={...beforeSession,paid:false,amount:0,manualAmount:false,requestId:linked.id};
    delete next.paidAt;delete next.sessionDate;
    return !!paymentWriter()?.replaceSession?.(s.id,next,{client:c,source:'session-installment-session-clear'});
  }
  function repairZeroPaidInstallment(c,s,preferredId){
    const sp=sessionPay(c,s),linked=linkedRequest(c,s,preferredId),p=paymentOf(c,linked);
    if(p?.mode!=='parts'||!sp.paid)return false;
    const existing=installmentPaymentForSession(c,linked,s);
    const amount=Math.max(0,Number(existing?.amount??sp.amount)||0);
    if(amount>0)return false;
    if(existing&&!paymentWriter()?.removePayment?.(linked.id,existing.id,{client:c,source:'session-installment-repair-remove'}))return false;
    const next={...sp,paid:false,amount:0,manualAmount:false};
    delete next.paidAt;delete next.sessionDate;
    return !!paymentWriter()?.replaceSession?.(s.id,next,{client:c,source:'session-installment-repair'});
  }
  function getDialogSession(c,dlg){
    const id=dlg?.dataset.sessionId;
    return id?ui()?.sessionById?.(c,id)||null:null;
  }
  function enhanceDialog(dlg,clientRef=null,sessionRef=null){
    if(!dlg||!dlg.open||dlg.querySelector('.session-editor-payment'))return;
    const grid=dlg.querySelector('.session-edit-grid'),requestSelect=grid?.querySelector('select:not(.session-format-select)');if(!grid)return;
    const c=clientRef||currentClient(),s=sessionRef||getDialogSession(c,dlg);if(!c||!s)return;
    dlg.dataset.sessionId=s.id;
    if(grid.querySelector('.session-editor-payment'))return;
    const dateInput=grid.querySelector('input[type="date"]');
    const dateWrap=document.createElement('div');dateWrap.className='session-date-payment-wrap';dateWrap.style.cssText='grid-column:1 / -1';grid.append(dateWrap);
    const box=document.createElement('div');
    box.className='session-editor-payment';
    box.innerHTML='<span class="session-editor-payment-label">Оплата:</span><button type="button" class="tk-btn session-editor-payment-state session-payment-toggle-stable"></button><div class="session-editor-payment-amount-wrap" hidden><span class="session-editor-payment-amount-label">Сумма:</span><input class="session-editor-payment-amount" type="number" min="0" step="100" placeholder="0"><span class="session-editor-payment-currency">₽</span></div>';
    const paymentPanel=document.createElement('section');paymentPanel.className='session-header-payment-panel';
    const paymentTitle=document.createElement('div');paymentTitle.className='session-header-panel-title';paymentTitle.textContent='Оплата сессии';paymentPanel.append(paymentTitle,box);dateWrap.append(paymentPanel);
    box.querySelector('.session-editor-payment-label').hidden=true;
    const paidAmount=document.createElement('span');paidAmount.className='session-paid-amount';paidAmount.style.cssText='font-size:13px;font-weight:700;white-space:nowrap';box.append(paidAmount);
    const receiptHost=document.createElement('span');receiptHost.className='session-editor-payment-receipt';
    box.appendChild(receiptHost);
    const installmentReceipt=document.createElement('span');
    installmentReceipt.className='session-editor-installment-receipt';
    installmentReceipt.hidden=true;
    paymentPanel.appendChild(installmentReceipt);
    const format=grid.querySelector('.session-format-field');if(format)dateWrap.append(format);
    const btn=box.querySelector('.session-editor-payment-state');
    const amountWrap=box.querySelector('.session-editor-payment-amount-wrap');
    const amountInput=box.querySelector('.session-editor-payment-amount');
    btn.dataset.sessionId=s.id;
    function render(){
      const preferredId=requestSelect?.value||s.requestId||sessionPay(c,s).requestId||'';
      const linked=linkedRequest(c,s,preferredId),p=paymentOf(c,linked),sp=sessionPay(c,s),existing=installmentPaymentForSession(c,linked,s);
      const repaired=repairZeroPaidInstallment(c,s,preferredId);
      btn.dataset.requestId=preferredId;box.hidden=false;
      const parts=p?.mode==='parts';
      amountWrap.hidden=!parts;
      const summary=box.querySelector('.session-paid-amount');
      summary.hidden=parts;summary.textContent='Сумма: '+money(sp.paid?Number(sp.amount)||priceForSession(c,s,preferredId):0)+' ₽';
      if(parts&&document.activeElement!==amountInput)amountInput.value=Number(existing?.amount??sp.amount)||0;
      amountInput.classList.toggle('invalid',parts&&sp.paid&&(Number(amountInput.value)||0)<=0);
      applyButtonState(btn,c,s,preferredId);
      const receipts=window.DiagnostikaPaymentReceipts;
      receipts?.mount?.(receiptHost,receipts.sessionRef(c,s,linked));
      // Installments hide the session payment status by design, but the
      // receipt for an installment linked to this session must remain visible.
      installmentReceipt.hidden=!(parts&&existing);
      if(parts&&existing)receipts?.mount?.(installmentReceipt,receipts.requestRef(c,linked,existing));
      else installmentReceipt.replaceChildren();
    }
    requestSelect?.addEventListener('change',render);
    amountInput.addEventListener('input',()=>amountInput.classList.remove('invalid'));
    amountInput.addEventListener('change',()=>{
      const preferredId=requestSelect?.value||s.requestId||sessionPay(c,s).requestId||'';
      const linked=linkedRequest(c,s,preferredId),p=paymentOf(c,linked),sp=sessionPay(c,s);
      if(p?.mode!=='parts'||!sp.paid)return;
      const amount=Math.max(0,Number(amountInput.value)||0);
      if(amount<=0){
        if(!persistInstallmentSessionPayment(c,s,preferredId,false,dateInput?.value||s.date||today(),0))return;
        amountInput.classList.add('invalid');
        applyButtonState(btn,c,s,preferredId);refreshGlobalPaymentUi();
        return;
      }
      persistInstallmentSessionPayment(c,s,preferredId,true,dateInput?.value||s.date||today(),amount);
      applyButtonState(btn,c,s,preferredId);render();refreshGlobalPaymentUi();
    });
    dialogControllers.set(dlg,{render});
    dlg.addEventListener('close',()=>dialogControllers.delete(dlg),{once:true});
    dlg.dataset.paymentEditorReady='1';
    render();
  }
  document.addEventListener('click',e=>{
    const btn=e.target?.closest?.('.session-editor-payment-state');if(!btn)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    const dlg=btn.closest('dialog.session-edit-dialog'),c=currentClient();if(!dlg||!c)return;
    const s=ui()?.sessionById?.(c,btn.dataset.sessionId)||getDialogSession(c,dlg);if(!s)return;
    const requestSelect=dlg.querySelector('.session-edit-grid select:not(.session-format-select)');const preferredId=requestSelect?.value||s.requestId||sessionPay(c,s).requestId||'';if(preferredId)linkSessionRequest(c,s,preferredId,'session-payment-toggle-link');
    const linked=linkedRequest(c,s,preferredId),p=paymentOf(c,linked);
    const dateInput=dlg.querySelector('.session-edit-grid input[type="date"]'),next=!sessionPay(c,s).paid;
    if(p?.mode==='parts'){
      const amountInput=dlg.querySelector('.session-editor-payment-amount');
      const amount=Math.max(0,Number(amountInput?.value)||0);
      if(next&&amount<=0){
        amountInput?.classList.add('invalid');
        amountInput?.focus();
        return;
      }
      amountInput?.classList.remove('invalid');
      if(!persistInstallmentSessionPayment(c,s,preferredId,next,dateInput?.value||s.date||today(),amount))return;
    }else{
      if(!persistSessionPayment(c,s,preferredId,next,dateInput?.value||s.date||today()))return;
    }
    dlg.dataset.saveGuardPaymentDraft=next?'1':'0';
    dlg.dataset.saveGuardSessionDirty='1';
    applyButtonState(btn,c,s,preferredId);dialogControllers.get(dlg)?.render?.();refreshGlobalPaymentUi();renderPaymentLedger();
    setTimeout(()=>{ui()?.refreshSessions?.();refreshGlobalPaymentUi();renderPaymentLedger();},0);
  },true);
  function renderPaymentLedger(){
    const dlg=document.querySelector('dialog.payment-dialog:has(#paymentMode)');if(!dlg)return;
    const mode=dlg.querySelector('#paymentMode')?.value||'';let ledger=dlg.querySelector('#sessionPaymentLedger');
    if(mode!=='session'){if(ledger)ledger.hidden=true;return;}
    const c=currentClient();if(!c)return;
    const requestId=dlg.dataset.requestId||ui()?.currentRequest?.(c)?.id||'';
    const request=ui()?.requestById?.(c,requestId)||ui()?.currentRequest?.(c)||null;
    if(!request)return;
    if(!ledger){ledger=document.createElement('div');ledger.id='sessionPaymentLedger';ledger.className='session-payment-ledger';const hint=dlg.querySelector('#paymentSessionHint');(hint||dlg.querySelector('#paymentSummary'))?.insertAdjacentElement('afterend',ledger);}
    ledger.hidden=false;
    const paid=(ui()?.sessionList?.(c)||[])
      .filter(s=>String(s?.requestId||sessionPay(c,s).requestId||'')===String(request.id)&&sessionPay(c,s).paid)
      .sort((a,b)=>String(sessionPay(c,b).paidAt||b.date||'').localeCompare(String(sessionPay(c,a).paidAt||a.date||'')));
    ledger.innerHTML=`<div class="session-payment-ledger-title">ВЕДОМОСТЬ ОПЛАТЫ СЕССИЙ — ЗАПРОС ${requestNumber(c,request)}: ${request.title||'Без названия'}</div>`;
    if(!paid.length){ledger.insertAdjacentHTML('beforeend','<div class="session-payment-ledger-empty">По текущему запросу оплаченных сессий пока нет.</div>');return;}
    paid.forEach(s=>{
      const sp=sessionPay(c,s);
      const configured=configuredPriceForSession(c,s,request.id);
      let amount=Number(sp.amount)||0;
      if(amount<=0||isClearlyBrokenLegacyAmount(amount,configured)){
        if(configured>0){
          const updated=paymentWriter()?.updateSession?.(
            s.id,
            {amount:configured},
            {client:c,source:'session-ledger-repair'}
          );
          if(updated)amount=configured;
        }
      }
      if(amount<=0)amount=priceForSession(c,s,request.id);
      const number=globalSessionNumber(c,s),paymentDate=sp.paidAt||today(),sessionDate=sp.sessionDate||s.date||'—';
      const row=document.createElement('div');row.className='session-payment-ledger-row';row.innerHTML=`<span>${fmtDate(paymentDate)}</span><span class="ok">✓ Сессия №${number} от ${fmtDate(sessionDate)}</span><strong>${money(amount)} ₽</strong>`;ledger.appendChild(row);
    });
  }
  function refresh(){for(const [dlg,controller] of dialogControllers){if(!dlg.isConnected){dialogControllers.delete(dlg);continue;}controller.render?.();}renderPaymentLedger();}
  document.addEventListener('diagnostika:session-editor-opened',event=>{
    const detail=event.detail||{};
    const mount=()=>{try{enhanceDialog(detail.dialog,detail.client,detail.session);}catch(error){console.error('Session payment editor:',error);}};
    mount();queueMicrotask(mount);setTimeout(mount,150);
  });
  document.addEventListener('input',e=>{if(e.target?.id==='sessionBasePrice'||e.target?.id==='sessionDiscount')setTimeout(renderPaymentLedger,0);});
  document.addEventListener('change',e=>{if(e.target?.id==='paymentMode'||e.target?.id==='sessionBasePrice'||e.target?.id==='sessionDiscount')setTimeout(refresh,0);});
  const events=window.DiagnostikaPlatform?.events;
  for(const type of ['payment:updated','payment:added','payment:deleted','session-payment:updated','session:updated','session:deleted'])events?.on?.(type,()=>setTimeout(refresh,0));
  setTimeout(refresh,0);
  window.DiagnostikaSessionPaymentEditor=Object.freeze({refresh,enhanceDialog});
})();