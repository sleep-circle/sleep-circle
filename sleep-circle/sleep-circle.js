const $ = (s) => document.querySelector(s);
let mode = 'wake';
let alarmAt = null,
  alarmTimer = null,
  ringing = false,
  timerSeconds = 1200,
  timerInterval = null,
  timerRunning = false,
  ctx;
const pad = (n) => String(n).padStart(2, '0');
function clockText(d) {
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}
function format12(value) {
  const [h, m] = value.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'صباحًا' : 'مساءً'}`;
}
function formatDate12(d) {
  return `${d.getHours() % 12 || 12}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'صباحًا' : 'مساءً'}`;
}
function parseTime(value) {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}
function fromMinutes(min) {
  min = (min + 1440) % 1440;
  return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
}
function toast(t) {
  const el = $('#toast');
  el.textContent = t;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}
function mountTimePicker(id) {
  const input = $('#' + id),
    wrap = document.createElement('div');
  wrap.className = 'time-picker';
  wrap.innerHTML =
    '<button type="button" class="time-display"><span class="time-display-value"></span><span class="clockmark">◷</span></button><div class="time-popover"><p class="picker-title">اختار الوقت</p><div class="picker-wheels"><div class="picker-unit"><span class="wheel-label">الساعة</span><div class="wheel-shell"><div class="picker-wheel" data-wheel="hour" role="listbox" aria-label="الساعة"></div></div></div><span class="picker-colon">:</span><div class="picker-unit"><span class="wheel-label">الدقائق</span><div class="wheel-shell"><div class="picker-wheel" data-wheel="minute" role="listbox" aria-label="الدقائق"></div></div></div></div><div class="period-buttons"><button type="button" data-period="AM">صباحًا</button><button type="button" data-period="PM">مساءً</button></div><button type="button" class="picker-done">تم</button></div>';
  input.type = 'hidden';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  let state = { hour: 6, minute: 0, period: 'AM' };
  const row = 42;
  function load() {
    const [h, m] = input.value.split(':').map(Number);
    state.hour = h % 12 || 12;
    state.minute = m;
    state.period = h < 12 ? 'AM' : 'PM';
    display();
    requestAnimationFrame(() => {
      wrap.querySelector('[data-wheel=hour]').scrollTop = (state.hour - 1) * row;
      wrap.querySelector('[data-wheel=minute]').scrollTop = state.minute * row;
      if (wrap.classList.contains('open')) refresh();
    });
  }
  function build(part) {
    const wheel = wrap.querySelector('[data-wheel="' + part + '"]'),
      max = part === 'hour' ? 12 : 59,
      min = part === 'hour' ? 1 : 0;
    wheel.innerHTML = Array.from(
      { length: max - min + 1 },
      (_, i) =>
        '<button type="button" class="wheel-item" role="option" aria-selected="false" data-index="' +
        i +
        '">' +
        String(i + min).padStart(2, '0') +
        '</button>',
    ).join('');
  }
  build('hour');
  build('minute');
  function sync(part, scroll) {
    const wheel = wrap.querySelector('[data-wheel="' + part + '"]'),
      idx = Math.max(0, Math.min(part === 'hour' ? 11 : 59, Math.round(wheel.scrollTop / row)));
    state[part] = idx + (part === 'hour' ? 1 : 0);
    wheel.querySelectorAll('.wheel-item').forEach((b, i) => {
      const on = i === idx;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (scroll) wheel.scrollTop = idx * row;
  }
  function display() {
    wrap.querySelector('.time-display-value').innerHTML =
      '<span class="time-main">' +
      String(state.hour).padStart(2, '0') +
      ':' +
      String(state.minute).padStart(2, '0') +
      '</span><span class="time-suffix">' +
      (state.period === 'AM' ? 'صباحًا' : 'مساءً') +
      '</span>';
  }
  function refresh(scroll) {
    ['hour', 'minute'].forEach((p) => sync(p, scroll));
    wrap
      .querySelectorAll('[data-period]')
      .forEach((b) => b.classList.toggle('active', b.dataset.period === state.period));
    display();
  }
  wrap.querySelectorAll('.picker-wheel').forEach((w) => {
    w.addEventListener(
      'scroll',
      () => {
        if (wrap.classList.contains('open')) {
          sync(w.dataset.wheel, false);
          display();
        }
      },
      { passive: true },
    );
    w.addEventListener('click', (e) => {
      const b = e.target.closest('.wheel-item');
      if (b) w.scrollTo({ top: +b.dataset.index * row, behavior: 'smooth' });
    });
  });
  function save() {
    let h = state.hour % 12;
    if (state.period === 'PM') h += 12;
    input.value = String(h).padStart(2, '0') + ':' + String(state.minute).padStart(2, '0');
    input.dispatchEvent(new Event('change', { bubbles: true }));
    wrap.classList.remove('open');
  }
  wrap.querySelector('.time-display').addEventListener('click', () => {
    document.querySelectorAll('.time-picker.open').forEach((p) => p !== wrap && p.classList.remove('open'));
    wrap.classList.add('open');
    load();
  });
  wrap.querySelectorAll('[data-period]').forEach((b) =>
    b.addEventListener('click', () => {
      state.period = b.dataset.period;
      display();
      wrap.querySelectorAll('[data-period]').forEach((x) => x.classList.toggle('active', x === b));
    }),
  );
  wrap.querySelector('.picker-done').addEventListener('click', save);
  wrap._refresh = load;
  load();
  return wrap;
}
function mountDurationPicker() {
  const select = $('#latency'),
    wrap = document.createElement('div');
  wrap.className = 'time-picker duration-picker';
  wrap.innerHTML =
    '<button type="button" class="time-display" id="latencyDisplay"><span class="time-display-value"></span><span class="clockmark">◷</span></button><div class="time-popover"><p class="picker-title">مدة محاولة النوم</p><div class="duration-options">' +
    [0, 5, 10, 15, 20, 30]
      .map(
        (n) =>
          `<button type="button" data-minutes="${n}">${n} ${[5, 10].includes(n) ? 'دقائق' : 'دقيقة'}</button>`,
      )
      .join('') +
    '</div></div>';
  select.parentNode.insertBefore(wrap, select);
  wrap.appendChild(select);
  function refresh() {
    wrap.querySelector('.time-display-value').innerHTML =
      `<span class="time-main">${select.value}</span><span class="time-suffix">دقيقة</span>`;
    wrap
      .querySelectorAll('[data-minutes]')
      .forEach((b) => b.classList.toggle('active', b.dataset.minutes === select.value));
  }
  wrap.querySelector('.time-display').addEventListener('click', () => {
    document.querySelectorAll('.time-picker.open').forEach((p) => p !== wrap && p.classList.remove('open'));
    wrap.classList.toggle('open');
  });
  wrap.querySelectorAll('[data-minutes]').forEach((b) =>
    b.addEventListener('click', () => {
      select.value = b.dataset.minutes;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      refresh();
      wrap.classList.remove('open');
    }),
  );
  wrap._refresh = refresh;
  refresh();
  return wrap;
}
function sanitizeTimerField(el, max) {
  el.addEventListener('input', () => {
    el.value = el.value
      .replace(/[٠-٩۰-۹]/g, (d) => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10))
      .replace(/\D/g, '')
      .slice(0, max);
    if (el.id === 'secs' && +el.value > 59) el.value = '59';
  });
}
function mountTimerList(id, title, suffix, max) {
  const input = $('#' + id),
    wrap = document.createElement('div');
  wrap.className = 'time-picker timer-value-picker';
  wrap.innerHTML = `<button type="button" class="time-display"><span class="time-display-value"></span><span class="clockmark">◷</span></button><div class="time-popover"><p class="picker-title">${title}</p><div class="timer-choice-list"></div></div>`;
  input.type = 'hidden';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  const list = wrap.querySelector('.timer-choice-list');
  list.innerHTML = Array.from(
    { length: max + 1 },
    (_, i) => `<button type="button" data-value="${i}">${id === 'secs' ? pad(i) : i}</button>`,
  ).join('');
  function refresh() {
    const value = Math.max(0, Math.min(max, parseInt(input.value, 10) || 0));
    input.value = String(value);
    wrap.querySelector('.time-display-value').innerHTML =
      `<span class="time-main">${id === 'secs' ? pad(value) : value}</span><span class="time-suffix">${suffix}</span>`;
    list
      .querySelectorAll('[data-value]')
      .forEach((b) => b.classList.toggle('active', +b.dataset.value === value));
  }
  wrap.querySelector('.time-display').addEventListener('click', () => {
    document.querySelectorAll('.time-picker.open').forEach((p) => p !== wrap && p.classList.remove('open'));
    refresh();
    wrap.classList.add('open');
    const active = list.querySelector('.active');
    if (active)
      list.scrollTop = active.offsetTop - list.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
  });
  list.querySelectorAll('[data-value]').forEach((b) =>
    b.addEventListener('click', () => {
      input.value = b.dataset.value;
      refresh();
      wrap.classList.remove('open');
    }),
  );
  wrap._refresh = refresh;
  refresh();
  return wrap;
}
function init() {
  const now = new Date();
  $('#today').textContent = new Intl.DateTimeFormat('ar-SA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  $('#heroClock').textContent = clockText(now);
  mountTimePicker('calcTime');
  $('#alarmTime').value = clockText(new Date(now.getTime() + 3600000));
  const alarmPicker = mountTimePicker('alarmTime');
  alarmPicker._refresh();
  mountDurationPicker();
  mountTimerList('hrs', 'اختر الساعات', 'ساعة', 23);
  mountTimerList('mins', 'اختر الدقائق', 'دقيقة', 59);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.time-picker'))
      document.querySelectorAll('.time-picker.open').forEach((p) => p.classList.remove('open'));
  });
}
document.querySelectorAll('.tab').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    const target = b.dataset.tab;
    document.getElementById(target).scrollIntoView({ behavior: 'smooth', block: 'center' });
  }),
);
document.querySelectorAll('[data-mode]').forEach((b) =>
  b.addEventListener('click', () => {
    mode = b.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('active', x === b));
    $('#timeLabel').textContent = mode === 'wake' ? 'متى تبغى تقوم؟' : 'متى تبغى تنام؟';
    $('#calculate').textContent =
      mode === 'wake' ? 'اعرض مواعيد النوم المناسبة' : 'اعرض مواعيد الاستيقاظ المناسبة';
    $('#results').classList.remove('show');
  }),
);
let cycleStart = 1;
function formatSleepDuration(hours) {
  if (hours === 1.5) return 'ساعة ونصف';
  if (hours === 1) return 'ساعة واحدة';
  if (hours === 2) return 'ساعتان';
  return `${hours} ساعات`;
}
function renderResults() {
  const base = parseTime($('#calcTime').value),
    lat = +$('#latency').value,
    cycles = Array.from({ length: 8 }, (_, i) => cycleStart + i);
  if (mode === 'wake') cycles.reverse();
  const list = cycles.map((cycle) => {
    const sleepMinutes = cycle * 90,
      offset = mode === 'wake' ? -(sleepMinutes + lat) : sleepMinutes + lat,
      raw = base + offset,
      time = fromMinutes(raw),
      dayOffset = Math.floor(raw / 1440),
      hours = sleepMinutes / 60,
      recommended = hours === 7.5;
    return { time, cycle, hours, dayOffset, recommended };
  });
  $('#resultHeading').textContent = mode === 'wake' ? 'مواعيد النوم' : 'مواعيد الاستيقاظ';
  let controls = $('#durationControls');
  if (!controls) {
    controls = document.createElement('div');
    controls.id = 'durationControls';
    controls.className = 'duration-controls';
    controls.innerHTML =
      '<div><button type="button" id="shorter">أوقات أقصر</button><button type="button" id="longer">أوقات أطول</button></div>';
    $('#resultList').before(controls);
    $('#shorter').addEventListener('click', () => {
      cycleStart = Math.max(1, cycleStart - 1);
      renderResults();
    });
    $('#longer').addEventListener('click', () => {
      cycleStart += 1;
      renderResults();
    });
  }
  $('#resultList').innerHTML = list
    .map((r) => {
      const day = r.dayOffset < 0 ? '' : r.dayOffset > 0 ? 'اليوم التالي' : 'اليوم نفسه',
        duration = formatSleepDuration(r.hours),
        cycleText = r.cycle === 1 ? 'دورة واحدة' : r.cycle === 2 ? 'دورتان' : `${r.cycle} دورات`;
      return `<div class="resultrow ${r.recommended ? 'best' : ''}"><div><div class="resulttime">${format12(r.time)}</div><div class="resultmeta">${day ? day + ' · ' : ''}${cycleText} · إجمالي النوم ${duration}</div></div><div class="resultside">${r.recommended ? '<span class="recommended">الأقرب إلى 8 ساعات</span>' : ''}</div></div>`;
    })
    .join('');
  $('#results').classList.add('show');
}
$('#calculate').addEventListener('click', () => {
  cycleStart = 1;
  renderResults();
});
function setAlarm(val) {
  toast('المنبّه يعمل عند تحميل التطبيق');
}
$('#setAlarm').addEventListener('click', () => setAlarm($('#alarmTime').value));
$('#notifyBtn').addEventListener('click', async () => {
  if (!('Notification' in window)) {
    toast('المتصفح لا يدعم إشعارات النظام');
    return;
  }
  try {
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? 'تم تفعيل الإشعارات' : 'لم يتم السماح بالإشعارات');
  } catch {
    toast('تعذر تفعيل الإشعارات');
  }
});
function sound() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i % 2 ? 660 : 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.4);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.4 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.4 + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.4);
      osc.stop(ctx.currentTime + i * 0.4 + 0.32);
    }
  } catch {}
}
function ringAlarm() {
  ringing = true;
  sound();
  $('#alarmStatus').innerHTML = '⏰ حان وقت المنبّه. <button class="mini" id="stopAlarm">إيقاف</button>';
  $('#stopAlarm').onclick = () => {
    ringing = false;
    $('#alarmStatus').textContent = 'تم إيقاف المنبّه.';
  };
  if ('Notification' in window && Notification.permission === 'granted')
    new Notification('دائرة النوم — حان وقت المنبّه', { body: 'افتح الموقع لإيقاف صوت التنبيه.' });
}
function updateTimer() {
  const h = Math.floor(timerSeconds / 3600),
    m = Math.floor((timerSeconds % 3600) / 60);
  $('#timerDisplay').textContent = pad(h) + ':' + pad(m);
}
$('#timerStart').addEventListener('click', () => {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
    $('#timerStart').textContent = 'تابع المؤقّت';
    return;
  }
  if ($('#timerStart').textContent !== 'تابع المؤقّت') {
    timerSeconds = Math.max(0, (+$('#hrs').value || 0) * 3600 + (+$('#mins').value || 0) * 60);
    if (!timerSeconds) {
      toast('أدخل مدة للمؤقّت');
      return;
    }
  }
  updateTimer();
  timerRunning = true;
  $('#timerStart').textContent = 'إيقاف مؤقت';
  $('#timerStatus').textContent = 'المؤقّت يعمل…';
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimer();
    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      $('#timerStart').textContent = 'ابدأ من جديد';
      $('#timerStatus').textContent = 'انتهى الوقت. أتمنى لك ليلة هادئة.';
      sound();
      if ('Notification' in window && Notification.permission === 'granted')
        new Notification('دائرة النوم — انتهى المؤقّت', { body: 'أتمنى لك ليلة هادئة.' });
      toast('انتهى المؤقّت');
    }
  }, 1000);
});
$('#timerReset').addEventListener('click', () => {
  clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = Math.max(0, (+$('#hrs').value || 0) * 3600 + (+$('#mins').value || 0) * 60);
  updateTimer();
  $('#timerStart').textContent = 'ابدأ المؤقّت';
  $('#timerStatus').textContent = 'خذ لحظة هادئة قبل النوم.';
});
init();
