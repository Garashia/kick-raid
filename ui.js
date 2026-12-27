const icons={
 play:'<path d="M5 2.9v18.2L21 12z" fill="currentColor" stroke-width="1.6"/>',
 next:'<path d="m3 4 7 8-7 8m10-16 7 8-7 8" stroke-width="4"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',
 minus:'<path d="M4 12h16"/>',
 pause:'<path d="M8 5v14M16 5v14" stroke-width="5"/>',
 book:'<path d="M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14"/>',
 trophy:'<path d="M6 3h12v4q0 8-6 9-6-1-6-9zM6 6H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 0h10"/>',
 star:'<path fill="currentColor" d="m12 1.7 3 6.5 7 1-5 5.1 1.3 7-6.3-3.4-6.3 3.4 1.3-7-5-5.1 7-1z"/>',
 heart:'<path fill="currentColor" d="M12 21S1 14 1 8a5.7 5.7 0 0 1 11-1 5.7 5.7 0 0 1 11 1c0 6-11 13-11 13Z"/>',
 sound:'<path d="M2 9h4l6-5v16l-6-5H2zM16 8q4 4 0 8m3-11q6 7 0 14"/>',
 muted:'<path d="M2 9h4l6-5v16l-6-5H2zM16 9l6 6m-6 0 6-6"/>',
 expand:'<path d="M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5"/>',
 reset:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
 route:'<path d="M5 16v-4q0-4 4-4h6m0-4 5 4-5 4"/><circle cx="5" cy="19" r="2.4"/><path d="m15 16 5 5m0-5-5 5"/>',
 energy:'<path fill="currentColor" d="M11 2 4 14h7l-1 8 10-13h-7l3-7Z"/>',
 cards:'<rect x="8" y="3" width="13" height="18" rx="2"/><path d="m5 6-3 1 3 13m9-12-2 5h4l-2 3"/>',
 goal:'<path d="M2 20V5h20v15m-19-9h18m-6-6v10M9 5v10m-6 1h18"/>',
 shot:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
 auto:'<path d="M3 5 12 2l9 3q0 14-9 17Q3 19 3 5Z"/><path d="m8 12 3 3 5-6"/>',
 dash:'<path d="M2 7h5m-6 5h9m-8 5h5M9 5l6 7-6 7m7-14 6 7-6 7"/>',
 lure:'<path d="M3 8l4-4 4 4M7 4v9q0 6 5 8m1-12 4-4 4 4m-4-4v8q0 4-2 5"/>',
 time:'<circle cx="12" cy="13" r="8.5"/><path d="M10 1h4m-2 4V1m-3 12h6m-3-3v6"/>',
 stop:'<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m15 9-4 1 1 4M3 14l4 1-1 4m15-9-4-1 1-4"/>',
 home:'<path d="M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9"/>',
 bot:'<rect x="3" y="6" width="18" height="14" rx="4"/><path d="m7 12 2 1m8-1-2 1m-3-7V2M1 11v4m22-4v4"/>',
};
export const icon=(id,cl='')=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" class="'+cl+'">'+icons[id]+'</svg>';
export const stars=n=>'<span class="stars" aria-label="星'+n+'個">'+[0,1,2].map(i=>icon('star',i<n?'':'dim')).join('')+'</span>';
export const btn=(id,txt,sym='',prime=false)=>'<button class="action '+(prime?'prime':'minor')+'" data-act="'+id+'"><span>'+(sym?icon(sym):'')+txt+'</span></button>';
export const pad=n=>String(n).padStart(2,'0');
export const pages=[
  ['攻撃の流れ',[
    ['route','選手から走る線を描く','作戦中は時間が止まります。最初はそのまま「キックオフ」でもOK。3人は矢印に沿って自動で走ります。'],
    ['bot','紫のロボをタップ','出現中や「！」の時に1 APで叩けます。近づきすぎるとボールを奪われます。パス成功で1 AP回復。'],
    ['goal','点線を越えてゴールを狙う','必要なパスを通し、点線を越えたらゴールの左右をタップ。1攻撃18秒。3回ミスする前に目標の得点を取ろう。']
  ]],
  ['ボールテクニック',[
    ['dash','パスとワンツー','味方か背番号をタップ。長押しして離すとロブでロボの上を越えます。受けて2.2秒以内に元の選手へ返すと加速！'],
    ['route','切り返し','空いた芝をタップするとボール保持者が一時的に進路を変えます。加速中はタックルをかわします。再使用まで2.3秒。'],
    ['shot','カーブとダイレクト','シュートボタンを左右に引いて離すとカーブ。短く押すと自動で左右を狙います。パスを受けて1.2秒以内なら球速アップ。']
  ]],
  ['作戦と戦術カード',[
    ['energy','走路と行動力（AP）','9 APから全員の走行距離に応じて消費。短いルートほどロボやカードに回せます。選手に触れて離すとその場で待機。'],
    ['cards','3枚の手札','作戦時に1枚予約、または試合中に発動。使うと次のカードが補充され、カードごとの待ち時間後にまた選べます。'],
    ['auto','自動迎撃と再指示','自動迎撃は残りAPでボールを守ります。1攻撃に1度、再指示で時間を止め、残った走行分を別のルートに配分できます。']
  ]]
];
