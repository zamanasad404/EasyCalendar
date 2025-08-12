(() => {
  const $ = s => document.querySelector(s);
  $('#makeLink').addEventListener('click', make);
  $('#copyBtn').addEventListener('click', () => {
    const val = $('#genUrl').value;
    if(!val) return;
    navigator.clipboard?.writeText(val);
    alert('Link copied.');
  });
  $('#shareBtn').addEventListener('click', async () => {
    const val = $('#genUrl').value;
    if(!val) return;
    try{
      if(navigator.share){
        await navigator.share({ title:'Easy Calendar task', url: val });
      } else {
        navigator.clipboard?.writeText(val);
        alert('Link copied (sharing not supported)');
      }
    }catch(e){}
  });

  function make(){
    const title = encodeURIComponent(($('#cTitle').value || '').trim());
    const time = encodeURIComponent($('#cTime').value || '');
    const emoji = encodeURIComponent($('#cEmoji').value || '📌');
    const day = $('#cDay').value ? new Date($('#cDay').value).toISOString().slice(0,10) : '';
    if(!title){ alert('Please enter a title.'); return; }
    const base = new URL('./index.html', location.href).toString();
    const u = `${base}?add=1&title=${title}&time=${time}&emoji=${emoji}&day=${encodeURIComponent(day)}`;
    $('#genUrl').value = u;
  }
})();