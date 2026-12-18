// Shared by the public example and role-scoped assistant responses.
function showLineage(queries = [], role = null) {
  const demo = !queries.length;
  const modal = document.createElement('dialog');
  modal.className = 'flow';
  modal.setAttribute('aria-labelledby', 'flowTitle');
  modal.innerHTML = `
    <div class="flowHead">
      <div><small>${demo ? 'EXAMPLE · ANNUAL RENT' : 'NORTHSTAR  /  QUERY INSPECTOR'}</small>
        <h2 id="flowTitle">Data lineage</h2></div>
      <select aria-label="Choose query" class="queryChoice" hidden></select>
      <button class="dismiss" aria-label="Close lineage">×</button>
    </div>
    <div class="flowContent"></div>`;
  document.body.append(modal);
  const find = selector => modal.querySelector(selector);
  const body = find('.flowContent');
  const chooser = find('.queryChoice');
  let pending, observer;
  modal.onclose = () => {
    pending?.abort();
    observer?.disconnect();
    modal.remove();
  };
  find('.dismiss').onclick = () => modal.close();
  modal.onclick = event => { if (event.target === modal) modal.close(); };
  modal.showModal();
  queries.forEach(({sql}, index) => {
    const table = sql.match(/\b(?:FROM|JOIN|INTO|UPDATE)\s+(?:SEMANTIC_VIEW\s*\()?\s*([\w."$]+)/i)?.[1];
    const name = table?.split('.').pop().replaceAll('"','');
    chooser.add(new Option('Query '+(index+1)+(name ? ' · '+name : ''), index));
  });
  chooser.hidden = queries.length < 2;
  const domainQuery = q => !/INFORMATION_SCHEMA|SHOW\s+|DESCRIBE\s+/i.test(q.sql);
  let preferred = queries.findLastIndex(q => domainQuery(q) && /\b(GROUP\s+BY|SEMANTIC_VIEW|SUM|COUNT|AVG|JOIN)\b/i.test(q.sql));
  if (preferred < 0) preferred = queries.findLastIndex(q => domainQuery(q) && !/\bLIMIT\s+1\b/i.test(q.sql));
  if (preferred < 0) preferred = queries.findLastIndex(domainQuery);
  chooser.selectedIndex = preferred < 0 ? queries.length - 1 : preferred;
  chooser.onchange = loadQuery;
  loadQuery();

  async function loadQuery() {
    pending?.abort();
    observer?.disconnect();
    const request = pending = new AbortController();
    const item = queries[chooser.selectedIndex] || {};
    body.innerHTML = '<p class="flowStatus" role="status">Building the data flow…</p>';
    try {
      const options = demo ? {} : {method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...item,role})};
      const response = await fetch(demo ? '/api/lineage/example' : '/api/lineage',
        {...options,signal:request.signal});
      const data = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok) throw Error(typeof data.detail === 'string' ? data.detail : 'Query unavailable');
      render(data,item);
    } catch (error) {
      if (request.signal.aborted) return;
      body.innerHTML = '<div class="flowStatus"><p></p><button>Retry</button></div>';
      find('.flowStatus p').textContent = 'Could not load lineage. '+error.message;
      find('.flowStatus button').onclick = loadQuery;
    }
  }

  function render(data, item) {
    const sources = data.source_tables || [], steps = data.transformations || [];
    const intermediate = data.intermediate_tables || [], output = data.output;
    const mappings = data.column_lineage || [];
    const fields = node => node.column_items?.length ? node.column_items : (node.columns || []).map(name => ({name}));
    const label = node => node.resolved_name || node.name || node.label || node.kind.replaceAll('_',' ');
    const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const text = value => Array.isArray(value) ? value.join(' · ') : String(value ?? '');
    body.innerHTML = `
      <div class="flowTools">
        <div class="switch"><button class="overview">Overview</button><button class="trace">Trace column</button></div>
        <select class="fieldChoice" aria-label="Output column" hidden></select>
        <span class="origin">${demo ? 'Example SQL · No live data' : data.snowflake_verified ? 'Snowflake metadata' : 'Parsed SQL'}</span>
        <div class="scaleTools"><button aria-label="Zoom out">−</button><button aria-label="Reset zoom">100%</button><button aria-label="Zoom in">+</button><button>Fit</button></div>
        <button class="sqlBtn">View SQL</button>
      </div>
      <div class="graphPort" tabindex="0" aria-label="Data flow diagram">
        <div class="graphSize"><div class="graphStage"></div></div>
      </div>
      <div class="flowInfo" aria-live="polite"></div>
      <div class="sqlView" hidden><button>Copy SQL</button><pre></pre></div>`;
    const port = find('.graphPort'), size = find('.graphSize'), stage = find('.graphStage');
    const detail = find('.flowInfo'), select = find('.fieldChoice');
    const sql = data.sql || item.sql || '';
    find('.sqlView pre').textContent = sql;
    find('.sqlBtn').onclick = e => {
      const panel = find('.sqlView');
      panel.hidden = !panel.hidden;
      e.currentTarget.textContent = panel.hidden ? 'View SQL' : 'Back to graph';
      find('.switch').inert = select.inert = find('.scaleTools').inert = !panel.hidden;
    };
    find('.sqlView button').onclick = async e => {
      const btn = e.currentTarget;
      try { await navigator.clipboard.writeText(sql); btn.textContent = 'Copied'; }
      catch { btn.textContent = 'Select SQL below to copy'; }
      setTimeout(() => btn.textContent = 'Copy SQL', 1800);
    };
    mappings.forEach((m,i) => select.add(new Option(m.output_col,i)));
    select.selectedIndex = Math.max(0,mappings.findIndex(m=>m.is_derived));
    find('.trace').disabled = !mappings.length;
    find('.overview').onclick = () => build(false);
    find('.trace').onclick = select.onchange = () => build(true);
    let scale = 1, autoFit = true, traceMode = false, vertical = false;
    const zoomButtons = find('.scaleTools').children;
    function zoom(next) {
      autoFit = next == null;
      const w = stage.offsetWidth, h = stage.offsetHeight;
      const fit = Math.min((port.clientWidth-8)/w, (port.clientHeight-8)/h,1);
      scale = Math.max(autoFit ? .2 : .25,Math.min(2,next ?? fit));
      stage.style.transform = 'scale('+scale+')';
      size.style.width = Math.ceil(w*scale)+'px';
      size.style.height = Math.ceil(h*scale)+'px';
      zoomButtons[1].textContent = Math.round(scale*100)+'%';
    }
    zoomButtons[0].onclick = () => zoom(scale-.15);
    zoomButtons[1].onclick = () => zoom(1);
    zoomButtons[2].onclick = () => zoom(scale+.15);
    zoomButtons[3].onclick = () => zoom();
    port.onpointerdown = e => {
      if (e.pointerType !== 'mouse' || e.target.closest('button') || e.button !== 0) return;
      port.setPointerCapture(e.pointerId);
      const x = port.scrollLeft+e.clientX, y = port.scrollTop+e.clientY;
      port.onpointermove = event => port.scrollTo(x-event.clientX,y-event.clientY);
    };
    port.onlostpointercapture = () => port.onpointermove = null;

    function inspect(title, rows) {
      detail.innerHTML = '<strong>'+esc(title)+'</strong><div>'+rows.filter(([,v])=>text(v).length)
        .map(([key,v])=>`<div><small>${esc(key)}</small>${esc(text(v))}</div>`).join('')+'</div>';
      detail.scrollTop = 0;
    }
    function build(trace) {
      traceMode = trace;
      vertical = port.clientWidth < 655;
      select.hidden = !trace;
      find('.overview').setAttribute('aria-pressed',!trace);
      find('.trace').setAttribute('aria-pressed',trace);
      const mapping = mappings[select.selectedIndex];
      let edges = data.edges || [];
      const columns = [];
      function group(title,kind,nodes) {
        if (nodes.length) columns.push({title,kind,nodes});
      }
      if (!trace) {
        group('Sources','source',sources);
        group('Processing','step',steps);
        group('Intermediate','middle',intermediate);
        group('Result','result',[output]);
      } else {
        const refs = mapping.sources || [], mids = mapping.intermediates || [];
        const subset = (nodes,selected) => nodes.filter(n=>selected.some(s=>s.table_id===n.id))
          .map(n=>({...n,column_items:selected.filter(s=>s.table_id===n.id).map(s=>({name:s.column}))}));
        const inputs = subset(sources,refs), via = subset(intermediate,mids);
        group('Inputs','source',[...inputs,...via]);
        group('Expression','step',[{id:'expr',kind:mapping.is_derived?'Calculation':'Direct mapping',items:[mapping.expression]}]);
        group('Result','result',[{...output,column_items:[{name:mapping.output_col,type:mapping.data_type}]}]);
        edges = [{from:'expr',to:output.id}];
        // The parser returns sets of dependencies, not pairwise CTE mappings.
        for (const node of [...inputs,...via]) edges.push({from:node.id,to:'expr'});
      }
      stage.classList.toggle('vertical',vertical);
      stage.style.transform = 'none';
      stage.innerHTML = '<svg aria-hidden="true" class="wires"><defs><marker id="tip" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0L7 3.5 0 7Z" fill="#378e83"/></marker></defs></svg>';
      const cards = new Map();
      for (const [index,{title,kind,nodes}] of columns.entries()) {
        const lane = document.createElement('div');
        lane.className = 'lane '+kind;
        lane.innerHTML = '<small>0'+(index+1)+' &nbsp; '+title+'</small>';
        stage.append(lane);
        for (const node of nodes) {
          const card = document.createElement('section');
          if (fields(node).length > 6) card.classList.add('dense');
          card.className = 'flowCard';
          const name = label(node);
          const isStep = kind==='step';
          const type = node.snowflake_object_type || node.object_type || node.operation || (isStep?'SQL':'CTE');
          card.innerHTML = `<button class="nodeTitle"><small>${esc(type.replaceAll('_',' '))}</small>${esc(name.split('.').slice(-2).join('.')).replaceAll('.', '.<wbr>')}</button>`;
          card.firstChild.title = name;
          card.firstChild.onclick = () => {
            cards.forEach(el=>el.classList.toggle('picked',el===card));
            stage.querySelectorAll('.wire').forEach((el,i)=>el.classList.toggle('faint',![el.dataset.a,el.dataset.b].includes(node.id)));
            inspect(name,[
              ['Type',type],['Aliases',node.aliases],['Usage',node.usage],['Rows',node.row_count ?? (kind==='result'?item.row_count:null)],
              ['Columns',fields(node).map(f=>f.name+(f.type?' ('+f.type+')':''))],
              ['Expressions',node.items],['Operations',node.operations],['Built from',node.source_tables],
              ['Base tables',node.base_tables],['Upstream',node.upstream_objects],['Relationships',node.relationships],
              ['Joins',node.join_conditions],['Target lag',node.target_lag],['Query ID',item.query_id]]);
          };
          if (isStep) for (const line of node.items || []) {
            const code = document.createElement('code');
            code.textContent = line;
            card.append(code);
          }
          for (const field of fields(node)) {
            const match = mappings.findIndex(m => kind==='result'
              ? m.output_col===field.name
              : [...(m.sources||[]),...(m.intermediates||[])].some(s=>s.table_id===node.id && s.column.toUpperCase()===field.name.toUpperCase()));
            const row = document.createElement(match>=0 && !trace?'button':'div');
            row.className = 'flowField';
            row.innerHTML = esc(field.name)+'<span>'+esc(field.type || (field.is_derived?'ƒx':''))+'</span>';
            if (row.tagName==='BUTTON') {
              row.title = 'Trace '+mappings[match].output_col;
              row.onclick = () => { select.selectedIndex = match; build(true); };
            }
            card.append(row);
          }
          cards.set(node.id,card);
          lane.append(card);
        }
      }
      if (trace) inspect(mapping.output_col,[['Expression',mapping.expression],
        ['Input columns',(mapping.sources||[]).map(s=>s.table_name+'.'+s.column).join(', ') || 'No source column identified'],
        ['Type',mapping.data_type]]);
      else inspect('Query overview',[
        ['Sources',sources.length],['Operations',steps.length],['Output columns',fields(output).length || 'Unknown'],
        ['Rows returned',item.row_count],['Query ID',item.query_id],
        ['Explore',mappings.length?'Select a field to trace it or a heading for metadata.':'Select a heading for metadata.']]);
      const bounds = stage.getBoundingClientRect();
      const svg = find('.wires');
      for (const edge of edges) {
        const a = cards.get(edge.from)?.getBoundingClientRect(), b = cards.get(edge.to)?.getBoundingClientRect();
        if (!a || !b) continue;
        const x = (vertical?a.left+a.width/2:a.right)-bounds.left;
        const y = (vertical?a.bottom:a.top+a.height/2)-bounds.top;
        const u = (vertical?b.left+b.width/2:b.left)-bounds.left;
        const v = (vertical?b.top:b.top+b.height/2)-bounds.top;
        const mid = vertical ? (y+v)/2 : (x+u)/2;
        const path = document.createElementNS('http://www.w3.org/2000/svg','path');
        path.dataset.a = edge.from;
        path.dataset.b = edge.to;
        path.setAttribute('class','wire');
        // Route branches outside stacked cards so they never cross field labels.
        if (vertical && (cards.get(edge.from).parentElement.children.length > 2 ||
                         cards.get(edge.to).parentElement.children.length > 2)) {
          const side = cards.get(edge.to).parentElement.children.length > 2 ? 1 : -1;
          const start = x + side*a.width/2;
          const end = u + side*b.width/2;
          const rail = start + side*14;
          path.setAttribute('d', 'M'+start+','+(y-a.height/2)+' H'+rail+' V'+(v+b.height/2)+' H'+end);
        } else {
          path.setAttribute('d',vertical ? `M${x},${y} C${x},${mid} ${u},${mid} ${u},${v}` : `M${x},${y} C${mid},${y} ${mid},${v} ${u},${v}`);
        }
        svg.append(path);
      }
      zoom();
      if (scale < .85) zoom(.9);
      port.scrollTo(0,0);
    }
    build(false);
    observer = new ResizeObserver(() => {
      if (!port.clientWidth) return;
      if ((port.clientWidth<655)!==vertical) build(traceMode);
      else if(autoFit) zoom();
    });
    observer.observe(port);
  }
}
