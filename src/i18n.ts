export type Lang = 'en' | 'ja' | 'my'
export const LANGS: Lang[] = ['en', 'ja', 'my']

const en = {
  title: 'Physical AI field guide',
  tagline: 'One robot arm, followed from real logs to a fitted simulator. Every number comes from a tracked result file.',
  langLabel: 'Language',
  chapters: 'Chapters',
  play: 'Play',
  pause: 'Pause',
  keys: 'Left / Right: step  ·  Space: play',
  source: 'Source',
  ch1: {
    nav: 'Does the sim match the real arm?',
    title: 'Does the simulator match the real arm?',
    intro: 'A real SO-ARM100 arm was driven by recorded commands. The same commands were replayed in MuJoCo, and the joint angles were compared. Tracking error = mean absolute angle difference, in degrees, on held-out episodes (episodes the fit never saw).',
    setLabel: 'Data',
    sets: { pickplace: 'pick-and-place (fit task)', stacking: 'stacking (new task)' },
    stages: [
      'Stage 0: default physics, mid-range joint offsets',
      'Stage 1: joint offsets fitted',
      'Stage 2: offsets + motor gain, damping, armature, friction fitted',
    ],
    stageShort: ['defaults', 'offsets', 'full fit'],
    axis: 'held-out tracking error (deg)',
    worst: 'Worst joint now',
    meanLabel: 'Mean over joints',
    log: 'Event log',
    check: 'Check: after the full fit, Elbow is still the worst joint on both tasks. Offsets only shift the zero angle; why can a constant shift not remove an error that changes with load?',
  },
  ch2: {
    nav: 'Does training cover the real arm?',
    title: 'Does domain randomization cover the real arm?',
    intro: 'Domain randomization (DR) trains a policy on many random versions of the simulator, so the real robot looks like one more version. Here the motor gain (kp) and joint friction (frictionloss) were refitted on each of 20 real episodes alone. Each dot is one episode, as a factor of the simulator value (dashed line = ×1). The shaded band is the range the DR config samples.',
    drLabel: 'DR config',
    dr: { default: 'default DR', real_informed: 'real-informed DR' },
    axis: 'fitted value as a factor of the simulator value',
    episode: 'episode',
    outsideLabel: 'episodes outside the band',
    check: 'Check: with the default DR, all 20 real friction fits sit above the band. What does a policy trained on that band never see, and why does widening only frictionloss fix it?',
  },
}
type Strings = typeof en

const ja: Strings = {
  title: 'フィジカル AI フィールドガイド',
  tagline: '1 台のロボットアームを、実機ログから同定済みシミュレータまで追う。数値はすべて追跡されている結果ファイルから。',
  langLabel: '言語',
  chapters: '章',
  play: '再生',
  pause: '一時停止',
  keys: '← / →: 1 段階移動  ·  Space: 再生',
  source: '出典',
  ch1: {
    nav: 'シミュレータは実機と一致するか？',
    title: 'シミュレータは実機アームと一致するか？',
    intro: '実機の SO-ARM100 を記録済みの指令で動かした。同じ指令を MuJoCo で再生し、関節角を比較する。追従誤差 = 角度差の絶対値の平均（度）。評価はホールドアウトのエピソード（同定に使っていないエピソード）で行う。',
    setLabel: 'データ',
    sets: { pickplace: 'ピック＆プレース（同定に使ったタスク）', stacking: '積み上げ（新しいタスク）' },
    stages: [
      '段階 0: 既定の物理パラメータ、関節オフセットは可動域の中央',
      '段階 1: 関節オフセットを同定',
      '段階 2: オフセット + モータゲイン・減衰・アーマチュア・摩擦を同定',
    ],
    stageShort: ['既定値', 'オフセット', '全同定'],
    axis: 'ホールドアウト追従誤差（度）',
    worst: '現在の最悪関節',
    meanLabel: '関節平均',
    log: 'イベントログ',
    check: '確認: 全同定の後も、両タスクで最悪の関節は Elbow のまま。オフセットはゼロ角をずらすだけ。負荷で変わる誤差を一定のずれで消せないのはなぜか？',
  },
  ch2: {
    nav: '学習は実機をカバーしているか？',
    title: 'ドメインランダム化は実機をカバーしているか？',
    intro: 'ドメインランダム化（DR）は、ランダムに変えた多数のシミュレータで方策を学習させ、実機をその 1 つとして扱えるようにする手法。ここでは実機 20 エピソードそれぞれ単独で、モータゲイン（kp）と関節摩擦（frictionloss）を再同定した。点 1 つが 1 エピソードで、シミュレータ値に対する倍率で示す（破線 = ×1）。網掛けの帯が DR 設定のサンプル範囲。',
    drLabel: 'DR 設定',
    dr: { default: '既定の DR', real_informed: '実機に合わせた DR' },
    axis: 'シミュレータ値に対する同定値の倍率',
    episode: 'エピソード',
    outsideLabel: '帯の外のエピソード',
    check: '確認: 既定の DR では、実機の摩擦同定 20 個すべてが帯より上にある。この帯で学習した方策が一度も見ないものは何か？ なぜ frictionloss だけを広げれば解決するのか？',
  },
}

// Burmese: written by the AI assistant, not yet read by a native speaker (study/physical-ai-field-guide.md, open questions).
const my: Strings = {
  title: 'Physical AI လက်စွဲ',
  tagline: 'စက်လက်တစ်ခုကို အစစ်အမှန် မှတ်တမ်းမှ ချိန်ညှိထားသော simulator အထိ လိုက်ကြည့်သည်။ ဂဏန်းတိုင်းသည် ခြေရာခံထားသော ရလဒ်ဖိုင်မှ လာသည်။',
  langLabel: 'ဘာသာစကား',
  chapters: 'အခန်းများ',
  play: 'ဖွင့်ရန်',
  pause: 'ခဏရပ်ရန်',
  keys: '← / →: တစ်ဆင့်ရွှေ့  ·  Space: ဖွင့်',
  source: 'ရင်းမြစ်',
  ch1: {
    nav: 'Simulator သည် စက်လက်အစစ်နှင့် ကိုက်ညီသလား?',
    title: 'Simulator သည် စက်လက်အစစ်နှင့် ကိုက်ညီသလား?',
    intro: 'SO-ARM100 စက်လက်အစစ်ကို မှတ်တမ်းတင်ထားသော command များဖြင့် မောင်းခဲ့သည်။ တူညီသော command များကို MuJoCo တွင် ပြန်ဖွင့်ပြီး joint ထောင့်များကို နှိုင်းယှဉ်သည်။ Tracking error = ထောင့်ကွာခြားချက် absolute တန်ဖိုး၏ ပျမ်းမျှ (ဒီဂရီ)၊ held-out episode များ (fit တွင် မသုံးခဲ့သော episode များ) ပေါ်တွင် တိုင်းသည်။',
    setLabel: 'ဒေတာ',
    sets: { pickplace: 'pick-and-place (fit လုပ်ခဲ့သော task)', stacking: 'stacking (task အသစ်)' },
    stages: [
      'အဆင့် 0: default physics၊ joint offset များ အလယ်တန်ဖိုး',
      'အဆင့် 1: joint offset များ fit လုပ်ပြီး',
      'အဆင့် 2: offset + motor gain၊ damping၊ armature၊ friction fit လုပ်ပြီး',
    ],
    stageShort: ['default', 'offset', 'အပြည့် fit'],
    axis: 'held-out tracking error (ဒီဂရီ)',
    worst: 'ယခု အဆိုးဆုံး joint',
    meanLabel: 'joint ပျမ်းမျှ',
    log: 'ဖြစ်ရပ်မှတ်တမ်း',
    check: 'စစ်ဆေးရန်: အပြည့် fit ပြီးနောက်တွင်လည်း task နှစ်ခုလုံး၌ Elbow သည် အဆိုးဆုံး joint ဖြစ်နေဆဲ။ Offset သည် သုည ထောင့်ကိုသာ ရွှေ့သည်။ ဝန်အလိုက် ပြောင်းလဲသော error ကို ကိန်းသေ ရွှေ့ခြင်းဖြင့် အဘယ်ကြောင့် မဖယ်ရှားနိုင်သနည်း?',
  },
  ch2: {
    nav: 'Training သည် စက်လက်အစစ်ကို လွှမ်းခြုံသလား?',
    title: 'Domain randomization သည် စက်လက်အစစ်ကို လွှမ်းခြုံသလား?',
    intro: 'Domain randomization (DR) သည် ကျပန်းပြောင်းထားသော simulator များစွာပေါ်တွင် policy ကို လေ့ကျင့်ပြီး စက်ရုပ်အစစ်ကို နောက်ထပ် ဗားရှင်းတစ်ခုလို မြင်စေသည်။ ဤနေရာတွင် motor gain (kp) နှင့် joint friction (frictionloss) ကို episode အစစ် 20 ခု တစ်ခုချင်းစီဖြင့် သီးခြား ပြန် fit လုပ်ခဲ့သည်။ အစက်တစ်ခုစီသည် episode တစ်ခုဖြစ်ပြီး simulator တန်ဖိုး၏ အဆ ဖြင့် ပြသည် (မျဉ်းပြတ် = ×1)။ အရိပ်ခြယ်ထားသော ဘန်းသည် DR config ၏ sample အပိုင်းအခြား ဖြစ်သည်။',
    drLabel: 'DR config',
    dr: { default: 'default DR', real_informed: 'အစစ်နှင့်ညှိထားသော DR' },
    axis: 'simulator တန်ဖိုး၏ အဆဖြင့် fit တန်ဖိုး',
    episode: 'episode',
    outsideLabel: 'ဘန်းအပြင်ဘက်ရှိ episode များ',
    check: 'စစ်ဆေးရန်: default DR တွင် friction fit အစစ် 20 ခုလုံးသည် ဘန်းအထက်တွင် ရှိသည်။ ဤဘန်းဖြင့် လေ့ကျင့်ထားသော policy သည် ဘာကို တစ်ခါမှ မမြင်ရသနည်း? frictionloss တစ်ခုတည်းကို ချဲ့ခြင်းဖြင့် အဘယ်ကြောင့် ပြေလည်သနည်း?',
  },
}

export const STRINGS: Record<Lang, Strings> = { en, ja, my }
export type { Strings }
