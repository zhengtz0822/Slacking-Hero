/* ============================================================
   摸鱼勇者 · 数据层
   角色、岗位技能、楼层、怪物、升级卡池
   ============================================================ */

(function () {
  "use strict";

  const RARITY = {
    common: { label: "普通", color: "#f8efd8", weight: 100 },
    rare: { label: "稀有", color: "#6fc7ff", weight: 52 },
    epic: { label: "史诗", color: "#c9a6ff", weight: 26 },
    legend: { label: "传说", color: "#ffd166", weight: 9 }
  };

  const CHARS = {
    yi: {
      id: "yi",
      name: "易公子",
      en: "YI GONGZI",
      role: "知识建设办公室 · 副主任",
      department: "知识建设办公室",
      tagline: "没实权，但有整套标准。",
      quote: "“流程不是用来卡的，是用来让事跑起来的。”",
      bio: "年轻，戴眼镜，部门副职。主要负责推动业务部门把“工作到底怎么开展、分哪些环节、每一步怎么做”说清楚：流程、标准、指导书、机制、知识库。实权约等于零，但标准怎么写归他管。战斗方式是把流程手册当飞刀，展开流程蓝图，把怪物拉进标准化落地的节奏里。",
      color: "#ffd166",
      color2: "#4dd7c2",
      difficulty: 2,
      difficultyText: "适合想边喝咖啡边把事理清楚的人",
      tags: ["非技术岗", "副职", "流程建设", "知识库", "戴眼镜"],
      stats: { 生存: 3, 输出: 3, 控场: 5, 操作: 2 },
      base: {
        hp: 125,
        speed: 214,
        damage: 19,
        interval: 0.72,
        projectiles: 1,
        pierce: 3,
        crit: 0.06,
        critMult: 1.55,
        pickup: 120,
        xpPct: 0.25,
        areaPct: 0.06,
        drPct: 0,
        regen: 0.3
      },
      weapon: {
        name: "流程手册",
        type: "paper",
        desc: "甩出流程手册页，自带穿透。页脚写着“本流程自发布之日起执行”。",
        full: "向最近的怪物甩出流程手册页，穿透 3 个目标。每一页都写清了输入、输出、责任人和关键节点。"
      },
      ultimate: {
        name: "流程落地",
        sub: "标准化风暴",
        icon: "图",
        desc: "展开流程蓝图，标注业务环节与标准动作；范围内怪物被流程梳理减速并持续掉血，周期性标准落地，结束机制闭环。",
        full: "召唤「现状梳理→流程设计→标准制定→培训宣贯→试点运行→推广复盘」流程蓝图。范围内怪物被流程梳理减速、持续掉血；每 1.2 秒触发一次「标准落地」冲击波，结束时「机制闭环」爆炸。",
        full2: "升级可增加节点、范围与持续时间；流程越完整，落地越稳。"
      },
      passive: {
        name: "知识沉淀",
        desc: "经验获取 +25%，把每一次击杀都沉淀成组织的知识资产。"
      },
      unique: "岗位特权：知识复利，经验 +25%；流程蓝图范围额外 +6%。",
      awakening: {
        name: "标准即真理",
        icon: "醒",
        desc: "Lv.24 自动觉醒：流程手册穿透 +2、分裂概率 +25%，分裂页伤害提升至 60%，流程蓝图范围 +10%。",
        mods: { pierce: 2, paperSplitChance: 0.25, ultRadiusPct: 0.1 }
      },
      hudQuote: "先定标准，再动手。"
    },

    rui: {
      id: "rui",
      name: "瑞哥儿",
      en: "RUI GE'ER",
      role: "全栈产品经理",
      department: "一人产线",
      tagline: "一个人，就是一条产线。",
      quote: "“这个需求很简单……等我练完这组，自己实现。”",
      bio: "微胖，戴眼镜，最近在健身；工位抽屉里全是蛋白粉、弹力带和还没拆封的健身环。名义上是产品经理，实际上产品设计、开发、测试、部署一条龙全包。白天写需求，晚上修 Bug，凌晨发版，间歇性练腿。战斗方式是三连需求飞刀，大招直接把整条 CI/CD 流水线砸到怪脸上。",
      color: "#ff8d6b",
      color2: "#ffd166",
      difficulty: 4,
      difficultyText: "适合手速比发版还快、体脂比代码低的人",
      tags: ["全栈", "产品经理", "微胖", "健身中", "戴眼镜"],
      stats: { 生存: 2, 输出: 5, 控场: 3, 操作: 5 },
      base: {
        hp: 100,
        speed: 226,
        damage: 7,
        interval: 0.34,
        projectiles: 3,
        spread: 0.17,
        pierce: 1,
        crit: 0.08,
        critMult: 1.75,
        pickup: 112,
        xpPct: 0,
        areaPct: 0,
        drPct: 0,
        regen: 0.3,
        volleyChance: 0.12
      },
      weapon: {
        name: "需求飞刀",
        type: "note",
        desc: "一次甩出三张需求便签，攻速极快。便签上写着“小改动”。",
        full: "向最近的怪物连发三张需求便签。12% 概率触发「并行开发」，额外打出一轮。"
      },
      ultimate: {
        name: "一键上线",
        sub: "全链路冲刺",
        icon: "上",
        desc: "召唤五段发布流水线，对密集怪群连续空袭；期间攻速与移速大幅提升。",
        full: "在怪最多的地方连续降下「需求冻结、UI 设计、编码冲刺、测试回归、生产发布」五段空袭，每段造成范围伤害。持续 7 秒内攻速 +80%、移速 +20%，最后以一次「上线成功」大爆炸收尾。",
        full2: "输出爆炸，但请注意别在上线时被怪摸到。"
      },
      passive: {
        name: "并行开发",
        desc: "12% 概率额外打出一轮攻击；攻速为全公司最快。"
      },
      unique: "岗位特权：普攻三连发，12% 概率额外触发一轮“并行开发”。",
      awakening: {
        name: "一人产线",
        icon: "醒",
        desc: "Lv.24 自动觉醒：攻击速度 +15%，并行开发概率 +20%，分裂便签伤害提升至 60%。",
        mods: { aspdPct: 0.15, volleyChance: 0.2, noteSplitChance: 0.25 }
      },
      hudQuote: "增肌期，能跑就行。"
    },

    ji: {
      id: "ji",
      name: "吉哥",
      en: "JI GE",
      role: "自动化总管",
      department: "综合事务与杂活中心",
      tagline: ".NET 隐士，会议克星。",
      quote: "“这个会我必须参加吗？……好，我写个脚本替我开。”",
      bio: "中年发福的自动化工程师，梳着大背头，不戴眼镜。擅长 .NET，却被领导安排去排会议、收表格、管资产、修打印机。外号“总管”。战斗方式是把所有杂活自动化：部署 .NET 炮台，再把一整间会议室砸到怪堆里，让怪物也体验一下周会。",
      color: "#b89cff",
      color2: "#57e3a5",
      difficulty: 3,
      difficultyText: "适合一边开会一边挂机的人",
      tags: ["自动化", ".NET", "中年发福", "大背头", "总管"],
      stats: { 生存: 5, 输出: 4, 控场: 4, 操作: 3 },
      base: {
        hp: 145,
        speed: 198,
        damage: 8,
        interval: 1.35,
        projectiles: 1,
        pierce: 0,
        crit: 0.04,
        critMult: 1.5,
        pickup: 116,
        xpPct: 0,
        areaPct: 0,
        drPct: 0,
        regen: 0.38,
        turretDmg: 8,
        turretInterval: 0.42,
        turretMax: 3,
        turretDuration: 12,
        turretRange: 390,
        turretBounce: 0,
        turretAspdBonus: 0.15,
        deployInterval: 0.85,
        turretProjectiles: 1
      },
      weapon: {
        name: "自动化炮台",
        type: "turret",
        desc: "自动部署 .NET 炮台，最多 3 座。炮台会替你上班。",
        full: "自动在脚边部署 .NET 自动化炮台，最多同时存在 3 座，持续 12 秒。炮台自动索敌射击。吉哥本人偶尔也会甩一把扳手。"
      },
      ultimate: {
        name: "紧急会议",
        sub: "周会结界",
        icon: "会",
        desc: "在怪最多的地方展开会议桌，把怪物拉进来开会，散会时原地爆炸。",
        full: "在怪群中心召唤「紧急会议」结界。范围内怪物被强制拉向会议桌，持续受到会议纪要伤害。5 秒后主持人宣布「散会！」，结界爆炸并造成巨额伤害；同时刷新炮台冷却并额外部署 2 座炮台。",
        full2: "范围大、控场强，适合把怪聚在一起一锅端。"
      },
      passive: {
        name: "总管光环",
        desc: "炮台持续时间 +30%，部署更快；所有自动化设备攻速 +15%。"
      },
      unique: "岗位特权：炮台持续 +30%，部署间隔短；炮台攻速 +15%。",
      awakening: {
        name: "无人值守",
        icon: "醒",
        desc: "Lv.24 自动觉醒：炮台上限 +2，炮台攻速 +25%，炮台弹射 +1，炮台持续 +3 秒。",
        mods: { turretMax: 2, turretAspdPct: 0.25, turretBounce: 1, turretDuration: 3 }
      },
      hudQuote: "我拉个会。"
    },

    peng: {
      id: "peng",
      name: "彭总",
      en: "PENG ZONG",
      role: "某公司 · 总经理助理",
      department: "总经理办公室",
      tagline: "大哥在上面，事就好办。",
      quote: "“这个 SKILL，本周五之前交。”",
      bio: "微胖，戴眼镜，曾经也是个瘦子。早年在知识建设办公室给易公子当副手，后来跳槽去了另一家公司，做到总经理助理。每周追着业务人员做 SKILL，催得比日历还准。他的“大哥”是公司二把手，所以打架时也习惯先把大哥请出来。战斗方式是甩出 SKILL 督办单标记怪物，再召唤大哥法相把场面镇住。",
      color: "#e0a34a",
      color2: "#ff6b78",
      difficulty: 2,
      difficultyText: "适合擅长借力打力、上面有人的职场人",
      tags: ["总助", "胖子", "戴眼镜", "SKILL 督办", "大哥"],
      stats: { 生存: 4, 输出: 3, 控场: 5, 操作: 2 },
      base: {
        hp: 140,
        speed: 204,
        damage: 9,
        interval: 0.74,
        projectiles: 2,
        spread: 0.12,
        pierce: 1,
        crit: 0.05,
        critMult: 1.6,
        pickup: 118,
        xpPct: 0,
        areaPct: 0.02,
        drPct: 0.03,
        regen: 0.34
      },
      weapon: {
        name: "SKILL 督办单",
        type: "skill",
        desc: "甩出两张 SKILL 督办单，命中后打上督办标记，标记目标受到的所有伤害提高。",
        full: "向最近的怪物甩出两张 SKILL 督办单，穿透 1 个目标。命中的怪物被督办标记 4 秒，期间受到的所有伤害 +12%。页脚写着：本周五之前交。"
      },
      ultimate: {
        name: "大哥救我",
        sub: "二把手降临",
        icon: "哥",
        desc: "危急时刻大喊「大哥救我」，召唤大哥法相镇场：持续锤击周围怪物，法相期间彭总减伤，结束时大哥发话全屏震荡。",
        full: "大喊「大哥救我」召唤大哥法相降临，持续 6 秒跟随彭总。每 0.9 秒向怪群最密处砸下「大哥一拳」，范围内怪物被减速并受到伤害；法相期间彭总受到伤害 -25%。结束时「大哥发话」造成大范围爆炸。",
        full2: "大哥在上面，输出和保命都有人罩。"
      },
      passive: {
        name: "上面有人",
        desc: "受到伤害 -3%；被督办标记的怪物受到的所有伤害 +12%。"
      },
      unique: "岗位特权：普攻附加督办标记，标记目标受伤 +12%；必杀「大哥救我」召唤法相。",
      awakening: {
        name: "法相真身",
        icon: "醒",
        desc: "Lv.24 自动觉醒：大哥法相持续 +2 秒，期间减伤提升至 35%，每 2.2 秒降下「大哥威压」，督办标记易伤 +3%。",
        mods: { maxHp: 20, drPct: 0.05, ultDuration: 2, markBonus: 0.03 }
      },
      hudQuote: "这个 SKILL，本周五之前交。"
    },

    bin: {
      id: "bin",
      name: "彬哥哥",
      en: "BIN GEGE",
      role: "研发中心 · Java 后端开发",
      department: "研发中心",
      tagline: "胸肌和代码，都要练到能跑。",
      quote: "“来，试一下。”",
      bio: "年轻 Java 程序员，刚结婚，蜜月回来继续卷。白天写 Spring，晚上练胸，自称有 B 罩杯，逢人就让人“来试一下”训练成果。代码要面向对象，健身也要面向对象。战斗方式是把 new 对象 当飞镖甩出去，弹射到下一个目标；被围住时大喊「来，试一下」，把怪物拉过来感受胸肌。",
      color: "#6ba8ff",
      color2: "#ff9bbd",
      difficulty: 3,
      difficultyText: "适合手速快、喜欢弹射和贴身反打的人",
      tags: ["Java", "后端", "刚结婚", "健身中", "B 罩杯"],
      stats: { 生存: 3, 输出: 4, 控场: 3, 操作: 5 },
      base: {
        hp: 118,
        speed: 222,
        damage: 8,
        interval: 0.4,
        projectiles: 2,
        spread: 0.1,
        pierce: 0,
        bounce: 1,
        crit: 0.08,
        critMult: 1.75,
        pickup: 114,
        xpPct: 0,
        areaPct: 0.02,
        drPct: 0.02,
        regen: 0.3,
        slowAuraPct: 0.06
      },
      weapon: {
        name: "new 对象",
        type: "object",
        desc: "甩出两个 new 对象，命中后弹射到附近的怪物。对象越 new 越多，GC 越来越忙。",
        full: "向最近的怪物甩出两个 new 对象，命中后弹射到附近的下一个目标，最多弹射 1 次。每个对象都实现了 Runnable。"
      },
      ultimate: {
        name: "来，试一下",
        sub: "胸肌嘲讽",
        icon: "试",
        desc: "挺胸嘲讽，把周围怪物拽到身边并减速；期间彬哥哥减伤 30%，结束时一记胸肌震击大范围爆炸。",
        full: "大喊「来，试一下」，范围内怪物被强行拉向彬哥哥并减速；期间彬哥哥受到伤害 -30%。5 秒后一记「胸肌震击」爆炸，范围内怪物受到巨额伤害并被击退。",
        full2: "来都来了，那就试一下。"
      },
      passive: {
        name: "胸肌护体",
        desc: "受到伤害 -3%，附近怪物移动速度 -6%。健身的成果都写在胸上。"
      },
      unique: "岗位特权：普攻 new 对象可弹射；必杀「来，试一下」嘲讽并反击。",
      awakening: {
        name: "胸肌完全体",
        icon: "醒",
        desc: "Lv.24 自动觉醒：自称的 B 罩杯进入完全体，「来，试一下」持续 +2 秒、减伤提升至 40%，胸肌震击范围 +30%，并周期性释放胸肌威压。",
        mods: { maxHp: 15, drPct: 0.04, ultDuration: 2, slowAuraPct: 0.03 }
      },
      hudQuote: "来，试一下。"
    },

    tian: {
      id: "tian",
      name: "天翼",
      en: "TIAN YI",
      role: "AI 创新中心 · 智能体开发",
      department: "AI 创新中心",
      tagline: "大数据喂出来的智能体，怕老婆是底层逻辑。",
      quote: "“这个智能体，我老婆不知道。”",
      bio: "中年发福的前大数据工程师，如今转做 AI 智能体开发。自称阅女无数，手机相册里存着大量“素材”，但老婆一来立刻切回工作群。白天训模型，晚上被模型训；一边讲大数据的威严，一边把求生欲写进需求文档。战斗方式是用推荐算法给怪物打画像，三层画像触发精准推送，再召唤智能体矩阵接管战场。",
      color: "#b388ff",
      color2: "#7ee0d5",
      difficulty: 3,
      difficultyText: "适合喜欢叠层引爆、召唤智能体和随时准备回家的人",
      tags: ["AI 智能体", "大数据", "中年发福", "阅女无数", "怕老婆"],
      stats: { 生存: 3, 输出: 4, 控场: 5, 操作: 3 },
      base: {
        hp: 126,
        speed: 208,
        damage: 8,
        interval: 0.48,
        projectiles: 2,
        spread: 0.1,
        pierce: 0,
        crit: 0.06,
        critMult: 1.65,
        pickup: 120,
        xpPct: 0.04,
        areaPct: 0.02,
        drPct: 0.04,
        regen: 0.32
      },
      weapon: {
        name: "精准推荐",
        type: "rec",
        desc: "甩出推荐卡片，命中会累积「用户画像」；叠满 3 层触发「精准推送」爆炸。",
        full: "向最近的怪物甩出两张推荐卡片。每次命中累积 1 层用户画像，叠满 3 层时触发「精准推送」，对周围怪物造成范围伤害并清空画像。"
      },
      ultimate: {
        name: "智能体矩阵",
        sub: "多智能体接管",
        icon: "智",
        desc: "召唤 3 个 AI 智能体环绕，持续向怪物发射推荐光束；结束时矩阵过载爆炸。",
        full: "召唤 3 个 AI 智能体环绕天翼，持续 7 秒。每个智能体每 0.6 秒向最近的怪物发射一道推荐光束；结束时「矩阵过载」大范围爆炸。",
        full2: "大数据是燃料，智能体是打手，老婆是最高权限。"
      },
      passive: {
        name: "怕老婆",
        desc: "受到伤害 -4%；生命低于 40% 时移动速度 +15%。"
      },
      unique: "岗位特权：画像叠满 3 层触发精准推送；必杀召唤智能体矩阵。",
      awakening: {
        name: "老婆查岗",
        icon: "醒",
        desc: "Lv.24 自动觉醒：每 15 秒老婆远程查岗，清除附近敌弹、击退怪物并回复 5% 生命；最大生命 +10。",
        mods: { maxHp: 10, drPct: 0.03 }
      },
      hudQuote: "这个智能体，我老婆不知道。"
    },

    jie: {
      id: "jie",
      name: "杰哥",
      en: "JIE GE",
      role: "AI 创新中心 · 智能体工程师",
      department: "AI 创新中心",
      tagline: "需求、代码、智能体一条龙；但请保持社交距离。",
      quote: "“这个需求我一条龙跟到底……先让我回家抱一下三宝。”",
      bio: "曾经是需求分析师，兼职写代码、测试、上线，一个人就是一条交付流水线；如今转型智能体工程师。最近家里迎来第三胎，白天训智能体，晚上哄三宝。别人问他累不累，他说累，但三宝是加成。战斗方式是把需求单和代码实体化甩出去，每第三次攻击变成「上线交付」，被围住时高喊「杰哥不要」撑开社交距离。",
      color: "#57e3a5",
      color2: "#ffcf5c",
      difficulty: 3,
      difficultyText: "适合喜欢节奏感、三下一爆和把怪推远的人",
      tags: ["需求分析", "一条龙", "智能体", "三宝爸", "杰哥不要"],
      stats: { 生存: 4, 输出: 4, 控场: 4, 操作: 3 },
      base: {
        hp: 124,
        speed: 210,
        damage: 9,
        interval: 0.52,
        projectiles: 2,
        spread: 0.1,
        pierce: 1,
        crit: 0.05,
        critMult: 1.6,
        pickup: 116,
        xpPct: 0,
        areaPct: 0,
        drPct: 0.04,
        regen: 0.36
      },
      weapon: {
        name: "一条龙",
        type: "req",
        desc: "甩出需求单和代码；每第 3 次攻击变成「上线交付」，穿透并爆炸。",
        full: "向最近的怪物甩出两张需求/代码卡片，穿透 1 个目标。每第 3 次攻击改为发射一枚「上线交付」包裹，穿透 3 个目标，首次命中时爆炸。"
      },
      ultimate: {
        name: "杰哥不要",
        sub: "保持社交距离",
        icon: "拒",
        desc: "展开社交距离结界，持续推开周围怪物、清除敌弹；期间减伤 40%，结束时「保持距离」爆炸。",
        full: "高喊「杰哥不要」，展开社交距离结界，持续 5 秒跟随杰哥。范围内怪物被持续推离并减速，敌弹被清除；期间杰哥受到伤害 -40%。结束时「保持距离」爆炸并回复 10% 生命。",
        full2: "不要靠这么近，谢谢。"
      },
      passive: {
        name: "三宝爸",
        desc: "受到伤害 -4%；每 15 秒获得 20 点家庭护盾并回复 2% 生命。三宝是加成，不是负担。"
      },
      unique: "岗位特权：每第 3 次普攻变为「上线交付」；必杀「杰哥不要」推开怪物并清弹。",
      awakening: {
        name: "三宝加持",
        icon: "醒",
        desc: "Lv.24 自动觉醒：家庭护盾改为每 10 秒 35 点并回复 3% 生命；最大生命 +20，减伤 +4%，「杰哥不要」持续 +2 秒。",
        mods: { maxHp: 20, drPct: 0.04, ultDuration: 2 }
      },
      hudQuote: "为了三宝，不能倒。"
    },

    lai: {
      id: "lai",
      name: "赖工",
      en: "LAI GONG",
      role: "交付中心 · 实施工程师",
      department: "交付中心",
      tagline: "白天实施，晚上上线，凌晨修 Bug。",
      quote: "“再等我十分钟，这个补丁打完就回。”",
      bio: "曾经在某辣条厂做员工，实施、研发、测试一条龙全都干；如今是交付工程师。喜欢加班，非常肝，弄得很晚，工位上常年备着辣条和能量饮料。别人下班他上线，别人睡觉他割接。战斗方式是把辣条当飞刀甩出去，附带上火灼烧；必杀进入「通宵割接」状态，攻速暴涨，天亮前把活干完。",
      color: "#ff6b4a",
      color2: "#6fa8ff",
      difficulty: 4,
      difficultyText: "适合越打越晚、越晚越猛，并且真的能熬的人",
      tags: ["实施工程师", "辣条厂", "一条龙", "加班", "肝帝"],
      stats: { 生存: 3, 输出: 5, 控场: 3, 操作: 4 },
      base: {
        hp: 116,
        speed: 218,
        damage: 7,
        interval: 0.36,
        projectiles: 2,
        spread: 0.1,
        pierce: 1,
        crit: 0.07,
        critMult: 1.7,
        pickup: 118,
        xpPct: 0,
        areaPct: 0,
        drPct: 0,
        regen: 0.3
      },
      weapon: {
        name: "辣条飞刀",
        type: "strip",
        desc: "甩出辣条飞刀，命中后让怪物「上火」持续灼烧。越加班，手越快。",
        full: "向最近的怪物甩出两根辣条飞刀，穿透 1 个目标。命中的怪物会「上火」3 秒，持续受到灼烧伤害。"
      },
      ultimate: {
        name: "通宵割接",
        sub: "凌晨上线",
        icon: "肝",
        desc: "进入通宵状态：攻速大幅提升、伤害提升，身边持续灼烧怪物；结束时天亮交付爆炸。",
        full: "进入「通宵割接」状态 8 秒：攻速 +120%、伤害 +30%、移速 -15%，身边持续灼烧周围怪物。结束时「天亮交付」爆炸并回复 10% 生命。",
        full2: "再等我十分钟，真的就十分钟。"
      },
      passive: {
        name: "越晚越肝",
        desc: "每 25 秒获得 1 层「加班」：攻速 +5%、伤害 +3%，最多 10 层；每层都会留在本层。"
      },
      unique: "岗位特权：辣条附加上火灼烧；加班层数越高，攻速和伤害越高。",
      awakening: {
        name: "肝帝",
        icon: "醒",
        desc: "Lv.24 自动觉醒：加班层数上限 +5（最多 15 层），每层额外 +0.5% 减伤；最大生命 +15，「通宵割接」持续 +2 秒。",
        mods: { maxHp: 15, drPct: 0.02, ultDuration: 2 }
      },
      hudQuote: "再等我十分钟。"
    },

    zhu: {
      id: "zhu",
      name: "柱哥",
      en: "ZHU GE",
      role: "智能体平台 · 架构师",
      department: "智能体平台",
      tagline: "架构要稳，文档要交，下班要准。",
      quote: "“这个方案我再改一版……下班前给你。”",
      bio: "中年程序员，前某上市公司研发 Leader，现在负责智能化 / 智能体平台架构设计。日常画架构、定标准、替领导写文档，还要应付领导突如其来的“在吗？”。据说他下班后很有安排，但本人从不展开说。战斗方式是把架构蓝图铺到战场上，用服务节点把怪物串成调用链；身边还有一圈架构节点护体，谁靠太近谁先断链。",
      color: "#9fb8d8",
      color2: "#ffcf5c",
      difficulty: 4,
      difficultyText: "适合会布节点、会拉扯、也懂什么时候该下班的人",
      tags: ["架构师", "前研发 Leader", "写文档", "接问候", "下班有安排"],
      stats: { 生存: 4, 输出: 4, 控场: 4, 操作: 4 },
      base: {
        hp: 130,
        speed: 208,
        damage: 9,
        interval: 0.55,
        projectiles: 2,
        spread: 0.1,
        pierce: 1,
        crit: 0.06,
        critMult: 1.65,
        pickup: 118,
        xpPct: 0,
        areaPct: 0.02,
        drPct: 0.02,
        regen: 0.32
      },
      weapon: {
        name: "架构蓝图",
        type: "arch",
        desc: "甩出架构图，命中标记「节点」；节点之间会连成调用链，伤害沿链传导。",
        full: "向最近的怪物甩出两张架构图，穿透 1 个目标。命中的怪物被标记为「节点」4 秒；节点之间距离足够近时会连成「调用链」，攻击任意节点会把部分伤害传导给链上的其他节点。"
      },
      ultimate: {
        name: "BRZ 下班",
        sub: "漂移入库",
        icon: "漂",
        desc: "柱哥不声不响地按了一下车钥匙，然后人车合一，漂移下班。",
        full: "持续 6 秒人车合一：移速大幅提升、受到伤害 -80%，车身撞击敌人造成伤害和击退，身后留下燃烧的轮胎印；结束时「漂移入库」爆炸并清空周围敌弹。",
        full2: "平时不提车，开大才发车。"
      },
      passive: {
        name: "架构星环",
        desc: "4 个架构节点环绕柱哥旋转，可拦截敌弹；节点碎裂后自动重建，并会向被标记的敌人发射调用链激光。"
      },
      unique: "岗位特权：节点调用链传导伤害；架构星环节点可拦截敌弹并重建。",
      awakening: {
        name: "作者权限",
        icon: "醒",
        desc: "Lv.24 自动觉醒：星环节点 +2，激光更强；每层一次，致命伤害时「这段重写」，回复 50% 生命、清空敌弹并重置 BRZ。",
        mods: { maxHp: 20, drPct: 0.03, orbCount: 2, ultDuration: 2, orbLaserPct: 0.3 }
      },
      hudQuote: "下班后有安排。"
    }
  };

  const CARD_OWNER = {
    yi: "易公子 · 专属",
    rui: "瑞哥儿 · 专属",
    ji: "吉哥 · 专属",
    peng: "彭总 · 专属",
    bin: "彬哥哥 · 专属",
    tian: "天翼 · 专属",
    jie: "杰哥 · 专属",
    lai: "赖工 · 专属",
    zhu: "柱哥 · 专属",
    all: "通用摸鱼学"
  };

  const CARD_TYPE = {
    weapon: "武器强化",
    ultimate: "必杀强化",
    passive: "岗位被动",
    survival: "生存技巧",
    general: "通用摸鱼"
  };

  /* mods(l) returns the *cumulative* bonus at card level l */
  const CARDS = [
    /* ---------------- 易公子 ---------------- */
    {
      id: "yi_doc",
      owner: "yi",
      name: "手册加厚",
      icon: "册",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "把事怎么做写清楚，本身就是一种攻击。",
      desc: "流程手册伤害 <b>+20%</b>，飞行速度提升，每 2 级穿透 <b>+1</b>。",
      mods: (l) => ({ dmgPct: 0.2 * l, pierce: Math.floor(l / 2), projSpeedPct: 0.07 * l })
    },
    {
      id: "yi_split",
      owner: "yi",
      name: "流程分支",
      icon: "支",
      type: "weapon",
      rarity: "epic",
      max: 4,
      flavor: "主干流程走得通，分支流程也得有人写。",
      desc: "流程手册首次命中时 <b>25%</b> 概率分裂成 <b>2 页</b>分支页（继承 <b>45%</b> 伤害）；攻击速度 <b>+4%</b>，满级必定分裂。",
      mods: (l) => ({ paperSplitChance: 0.25 * l, aspdPct: 0.04 * l })
    },
    {
      id: "yi_flow",
      owner: "yi",
      name: "流程蓝图",
      icon: "图",
      type: "ultimate",
      rarity: "epic",
      max: 5,
      flavor: "多一个环节，就多一个把事做对的机会。",
      desc: "流程落地范围 <b>+14%</b>，持续 <b>+1 秒</b>；每 2 级增加 <b>1 个流程节点</b>。",
      mods: (l) => ({ ultRadiusPct: 0.14 * l, ultDuration: 1 * l, ultNodes: Math.floor(l / 2) })
    },
    {
      id: "yi_know",
      owner: "yi",
      name: "知识沉淀",
      icon: "知",
      type: "passive",
      rarity: "rare",
      max: 5,
      flavor: "把散落的经验，沉淀成可复用的标准。",
      desc: "经验获取 <b>+16%</b>，最大生命 <b>+10</b>，升级时额外回复 <b>2 点生命</b>。",
      mods: (l) => ({ xpPct: 0.16 * l, maxHp: 10 * l, levelHeal: 2 * l })
    },
    {
      id: "yi_guo",
      owner: "yi",
      name: "责任到人",
      icon: "责",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "流程清楚之后，责任自然就清晰了。",
      desc: "闪避 <b>+4%</b>；受击时有 <b>9%</b> 概率触发机制兜底，把伤害转给最近的怪物。",
      mods: (l) => ({ dodge: 0.04 * l, deflectChance: 0.09 * l })
    },
    {
      id: "yi_minutes",
      owner: "yi",
      name: "复盘迭代",
      icon: "复",
      type: "passive",
      rarity: "rare",
      max: 4,
      flavor: "每完成一轮，就沉淀一版更好的做法。",
      desc: "击杀时 <b>12%</b> 概率刷新普攻冷却，并有机会留下 <b>1 份复盘纪要</b>（可回复生命）。",
      mods: (l) => ({ resetChance: 0.12 * l, minuteDrop: 0.05 * l })
    },

    /* ---------------- 瑞哥儿 ---------------- */
    {
      id: "rui_gold",
      owner: "rui",
      name: "需求镀金",
      icon: "金",
      type: "weapon",
      rarity: "epic",
      max: 5,
      flavor: "给需求加个金色边框，看起来就值钱了。",
      desc: "需求飞刀伤害 <b>+13%</b>，每 2 级额外发射 <b>+1</b> 张便签。",
      mods: (l) => ({ dmgPct: 0.13 * l, projectiles: Math.floor(l / 2) })
    },
    {
      id: "rui_fission",
      owner: "rui",
      name: "需求裂变",
      icon: "裂",
      type: "weapon",
      rarity: "epic",
      max: 4,
      flavor: "一个需求拆成两个，两个再拆成四个。",
      desc: "需求便签首次命中时 <b>25%</b> 概率裂变成 <b>2 张</b>子便签，继承 <b>45%</b> 伤害；满级必定裂变。",
      mods: (l) => ({ noteSplitChance: 0.25 * l })
    },
    {
      id: "rui_agile",
      owner: "rui",
      name: "敏捷开发",
      icon: "敏",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "两天一个迭代，一天两个需求。",
      desc: "攻击速度 <b>+18%</b>，移动速度 <b>+6%</b>。",
      mods: (l) => ({ aspdPct: 0.18 * l, movePct: 0.06 * l })
    },
    {
      id: "rui_rollback",
      owner: "rui",
      name: "一键回滚",
      icon: "滚",
      type: "survival",
      rarity: "legend",
      max: 2,
      flavor: "上线失败不可怕，可怕的是没有回滚方案。",
      desc: "获得 <b>1 次复活</b>，复活时回复 50% 生命；最大生命 <b>+15</b>。",
      mods: (l) => ({ revive: l, maxHp: 15 * l })
    },
    {
      id: "rui_stress",
      owner: "rui",
      name: "全链路压测",
      icon: "压",
      type: "passive",
      rarity: "epic",
      max: 5,
      flavor: "先把它压崩，再告诉老板这是预期行为。",
      desc: "暴击率 <b>+7%</b>，暴击伤害 <b>+18%</b>；满级后暴击会引发小型代码爆炸。",
      mods: (l) => ({ crit: 0.07 * l, critMult: 0.18 * l, critExplode: l >= 5 ? 1 : 0 })
    },
    {
      id: "rui_parallel",
      owner: "rui",
      name: "并行开发",
      icon: "并",
      type: "passive",
      rarity: "rare",
      max: 4,
      flavor: "左手写前端，右手写后端，脚踩测试环境。",
      desc: "「并行开发」触发概率 <b>+10%</b>，飞刀速度 <b>+10%</b>。",
      mods: (l) => ({ volleyChance: 0.1 * l, projSpeedPct: 0.1 * l })
    },
    {
      id: "rui_deploy",
      owner: "rui",
      name: "一键部署",
      icon: "部",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "周五下午六点，一键部署到生产环境。",
      desc: "一键上线伤害 <b>+18%</b>，持续时间 <b>+0.8 秒</b>，期间攻速再 <b>+10%</b>。",
      mods: (l) => ({ ultPowerPct: 0.18 * l, ultDuration: 0.8 * l, ultAspdPct: 0.1 * l })
    },

    /* ---------------- 吉哥 ---------------- */
    {
      id: "ji_line",
      owner: "ji",
      name: "自动化产线",
      icon: "产",
      type: "weapon",
      rarity: "epic",
      max: 5,
      flavor: "只要脚本写得好，天天都能早下班。",
      desc: "炮台上限 <b>+1</b>（1/3/5 级），炮台伤害 <b>+18%</b>，持续时间 <b>+1.5 秒</b>。",
      mods: (l) => ({
        turretMax: [0, 1, 1, 2, 2, 3][l] || 0,
        turretDmgPct: 0.18 * l,
        turretDuration: 1.5 * l
      })
    },
    {
      id: "ji_minutes",
      owner: "ji",
      name: "会议纪要",
      icon: "纪",
      type: "ultimate",
      rarity: "rare",
      max: 5,
      flavor: "会议可以不开，纪要不能不写。",
      desc: "紧急会议范围 <b>+15%</b>，持续 <b>+0.7 秒</b>，吸引力度提升。",
      mods: (l) => ({ ultRadiusPct: 0.15 * l, ultDuration: 0.7 * l })
    },
    {
      id: "ji_coffee",
      owner: "ji",
      name: "咖啡因过载",
      icon: "咖",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "血液里流的是美式，不是血。",
      desc: "炮台攻击速度 <b>+18%</b>，移动速度 <b>+4%</b>。",
      mods: (l) => ({ turretAspdPct: 0.18 * l, movePct: 0.04 * l })
    },
    {
      id: "ji_reflect",
      owner: "ji",
      name: ".NET 反射",
      icon: ".N",
      type: "weapon",
      rarity: "epic",
      max: 4,
      flavor: "运行时动态调用：打工人·加班()。",
      desc: "炮台子弹弹射 <b>+1</b>（每 2 级），炮台伤害 <b>+10%</b>。",
      mods: (l) => ({ turretBounce: Math.floor(l / 2), turretDmgPct: 0.1 * l })
    },
    {
      id: "ji_multitask",
      owner: "ji",
      name: "多线程总管",
      icon: "线",
      type: "passive",
      rarity: "rare",
      max: 4,
      flavor: "一边开会，一边修打印机，一边写脚本。",
      desc: "部署间隔 <b>-12%</b>，炮台持续时间 <b>+1 秒</b>；3 级起炮台额外发射 <b>1 发</b>。",
      mods: (l) => ({ deployCdPct: 0.12 * l, turretDuration: 1 * l, turretProjectiles: l >= 3 ? 1 : 0 })
    },

    /* ---------------- 彭总 ---------------- */
    {
      id: "peng_skill",
      owner: "peng",
      name: "督办加急",
      icon: "督",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "加急不是目的，让业务部门记得交才是。",
      desc: "SKILL 督办单伤害 <b>+18%</b>，每 2 级额外甩出 <b>+1</b> 张督办单。",
      mods: (l) => ({ dmgPct: 0.18 * l, projectiles: Math.floor(l / 2) })
    },
    {
      id: "peng_mark",
      owner: "peng",
      name: "标记复盘",
      icon: "标",
      type: "passive",
      rarity: "epic",
      max: 4,
      flavor: "被点名的需求，才会被真正重视。",
      desc: "督办标记持续 <b>+1.2 秒</b>，标记目标受到的所有伤害额外 <b>+3%</b>。",
      mods: (l) => ({ markDuration: 1.2 * l, markBonus: 0.03 * l })
    },
    {
      id: "peng_brother",
      owner: "peng",
      name: "大哥的面子",
      icon: "哥",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "大哥往那一站，事情就成了一半。",
      desc: "「大哥救我」范围 <b>+15%</b>，持续 <b>+0.8 秒</b>，伤害 <b>+12%</b>。",
      mods: (l) => ({ ultRadiusPct: 0.15 * l, ultDuration: 0.8 * l, ultPowerPct: 0.12 * l })
    },
    {
      id: "peng_guard",
      owner: "peng",
      name: "上面有伞",
      icon: "罩",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "出了事，先给大哥打个电话。",
      desc: "受到伤害降低 <b>4%</b>，最大生命 <b>+12</b>。",
      mods: (l) => ({ drPct: 0.04 * l, maxHp: 12 * l })
    },
    {
      id: "peng_weekly",
      owner: "peng",
      name: "每周 SKILL",
      icon: "周",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "周一布置，周三催办，周五收作业。",
      desc: "攻击速度 <b>+14%</b>，移动速度 <b>+4%</b>，督办标记持续 <b>+0.4 秒</b>。",
      mods: (l) => ({ aspdPct: 0.14 * l, movePct: 0.04 * l, markDuration: 0.4 * l })
    },

    /* ---------------- 彬哥哥 ---------------- */
    {
      id: "bin_object",
      owner: "bin",
      name: "对象工厂",
      icon: "对",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "new 一个不够，就 new 一打。",
      desc: "new 对象伤害 <b>+16%</b>，每 2 级额外甩出 <b>+1</b> 个对象。",
      mods: (l) => ({ dmgPct: 0.16 * l, projectiles: Math.floor(l / 2) })
    },
    {
      id: "bin_bounce",
      owner: "bin",
      name: "多态弹射",
      icon: "弹",
      type: "weapon",
      rarity: "epic",
      max: 4,
      flavor: "父类引用指向子类对象，弹到谁算谁。",
      desc: "new 对象弹射 <b>+1</b>，弹道速度 <b>+8%</b>。",
      mods: (l) => ({ bounce: l, projSpeedPct: 0.08 * l })
    },
    {
      id: "bin_taunt",
      owner: "bin",
      name: "来都来了",
      icon: "试",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "来都来了，不试一下多可惜。",
      desc: "「来，试一下」范围 <b>+15%</b>，持续 <b>+0.8 秒</b>，伤害 <b>+12%</b>。",
      mods: (l) => ({ ultRadiusPct: 0.15 * l, ultDuration: 0.8 * l, ultPowerPct: 0.12 * l })
    },
    {
      id: "bin_workout",
      owner: "bin",
      name: "增肌期",
      icon: "肌",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "碳水是补剂，代码是蛋白粉。",
      desc: "最大生命 <b>+16</b>，受到伤害降低 <b>3%</b>，每秒回复 <b>0.1</b> 点生命。",
      mods: (l) => ({ maxHp: 16 * l, drPct: 0.03 * l, regen: 0.1 * l })
    },
    {
      id: "bin_hotswap",
      owner: "bin",
      name: "热部署",
      icon: "热",
      type: "passive",
      rarity: "rare",
      max: 5,
      flavor: "改完代码不用重启，击杀也不用。",
      desc: "攻击速度 <b>+12%</b>，击杀时 <b>6%</b> 概率刷新普攻冷却。",
      mods: (l) => ({ aspdPct: 0.12 * l, resetChance: 0.06 * l })
    },

    /* ---------------- 天翼 ---------------- */
    {
      id: "tian_rec",
      owner: "tian",
      name: "推荐算法",
      icon: "荐",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "猜你喜欢，猜错了就再推一次。",
      desc: "推荐卡片伤害 <b>+16%</b>，每 2 级额外甩出 <b>+1</b> 张。",
      mods: (l) => ({ dmgPct: 0.16 * l, projectiles: Math.floor(l / 2) })
    },
    {
      id: "tian_profile",
      owner: "tian",
      name: "用户画像",
      icon: "像",
      type: "passive",
      rarity: "epic",
      max: 4,
      flavor: "标签打得越准，推送越致命。",
      desc: "「精准推送」伤害 <b>+30%</b>，范围 <b>+10%</b>。",
      mods: (l) => ({ profilePower: 0.3 * l, profileRadiusPct: 0.1 * l })
    },
    {
      id: "tian_agent",
      owner: "tian",
      name: "智能体矩阵",
      icon: "智",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "一个智能体不够，就多开几个。",
      desc: "必杀持续 <b>+0.8 秒</b>，伤害 <b>+12%</b>；3 级起额外召唤 <b>1 个智能体</b>。",
      mods: (l) => ({ ultDuration: 0.8 * l, ultPowerPct: 0.12 * l, agentCount: l >= 3 ? 1 : 0 })
    },
    {
      id: "tian_wife",
      owner: "tian",
      name: "求生欲",
      icon: "生",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "老婆发消息，三秒内必须回。",
      desc: "受到伤害降低 <b>4%</b>，最大生命 <b>+12</b>。",
      mods: (l) => ({ drPct: 0.04 * l, maxHp: 12 * l })
    },
    {
      id: "tian_album",
      owner: "tian",
      name: "相册管理",
      icon: "册",
      type: "passive",
      rarity: "rare",
      max: 5,
      flavor: "相册要分类，浏览记录也要。",
      desc: "暴击率 <b>+5%</b>，攻击速度 <b>+8%</b>。",
      mods: (l) => ({ crit: 0.05 * l, aspdPct: 0.08 * l })
    },

    /* ---------------- 杰哥 ---------------- */
    {
      id: "jie_chain",
      owner: "jie",
      name: "需求一条龙",
      icon: "龙",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "需求、代码、测试、上线，一个人全包。",
      desc: "一条龙伤害 <b>+16%</b>，每 2 级额外甩出 <b>+1</b> 张卡片。",
      mods: (l) => ({ dmgPct: 0.16 * l, projectiles: Math.floor(l / 2) })
    },
    {
      id: "jie_deliver",
      owner: "jie",
      name: "准时交付",
      icon: "交",
      type: "passive",
      rarity: "epic",
      max: 4,
      flavor: "上线时间说到做到，除非三宝半夜哭。",
      desc: "「上线交付」伤害 <b>+30%</b>，范围 <b>+10%</b>。",
      mods: (l) => ({ deliverPower: 0.3 * l, deliverRadiusPct: 0.1 * l })
    },
    {
      id: "jie_space",
      owner: "jie",
      name: "社交距离",
      icon: "距",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "一米的距离，是对彼此最基本的尊重。",
      desc: "「杰哥不要」范围 <b>+15%</b>，持续 <b>+0.8 秒</b>，伤害 <b>+12%</b>。",
      mods: (l) => ({ ultRadiusPct: 0.15 * l, ultDuration: 0.8 * l, ultPowerPct: 0.12 * l })
    },
    {
      id: "jie_three",
      owner: "jie",
      name: "三宝爸",
      icon: "宝",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "三宝给的抗压能力，比加班强。",
      desc: "最大生命 <b>+16</b>，受到伤害降低 <b>3%</b>，每秒回复 <b>0.1</b> 点生命。",
      mods: (l) => ({ maxHp: 16 * l, drPct: 0.03 * l, regen: 0.1 * l })
    },
    {
      id: "jie_family",
      owner: "jie",
      name: "家庭的力量",
      icon: "家",
      type: "passive",
      rarity: "rare",
      max: 5,
      flavor: "累是真的，幸福也是真的。",
      desc: "攻击速度 <b>+12%</b>，击杀回复 <b>0.1</b> 点生命。",
      mods: (l) => ({ aspdPct: 0.12 * l, healOnKill: 0.1 * l })
    },

    /* ---------------- 赖工 ---------------- */
    {
      id: "lai_strip",
      owner: "lai",
      name: "辣条加量",
      icon: "辣",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "加量不加价，加班不加工资。",
      desc: "辣条飞刀伤害 <b>+16%</b>，每 2 级额外甩出 <b>+1</b> 根。",
      mods: (l) => ({ dmgPct: 0.16 * l, projectiles: Math.floor(l / 2) })
    },
    {
      id: "lai_burn",
      owner: "lai",
      name: "上火",
      icon: "火",
      type: "passive",
      rarity: "epic",
      max: 4,
      flavor: "辣条吃多了，火气自然大。",
      desc: "上火灼烧伤害 <b>+30%</b>，持续时间 <b>+0.5 秒</b>。",
      mods: (l) => ({ burnPowerPct: 0.3 * l, burnDuration: 0.5 * l })
    },
    {
      id: "lai_night",
      owner: "lai",
      name: "通宵割接",
      icon: "夜",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "凌晨两点，正是上线的好时候。",
      desc: "「通宵割接」持续 <b>+0.8 秒</b>，伤害 <b>+12%</b>。",
      mods: (l) => ({ ultDuration: 0.8 * l, ultPowerPct: 0.12 * l })
    },
    {
      id: "lai_liver",
      owner: "lai",
      name: "护肝片",
      icon: "护",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "肝是消耗品，护肝片是必需品。",
      desc: "最大生命 <b>+16</b>，受到伤害降低 <b>3%</b>，每秒回复 <b>0.1</b> 点生命。",
      mods: (l) => ({ maxHp: 16 * l, drPct: 0.03 * l, regen: 0.1 * l })
    },
    {
      id: "lai_overtime",
      owner: "lai",
      name: "加班费",
      icon: "费",
      type: "passive",
      rarity: "rare",
      max: 5,
      flavor: "钱不钱的无所谓，主要是喜欢这个点下班。",
      desc: "攻击速度 <b>+12%</b>，移动速度 <b>+4%</b>。",
      mods: (l) => ({ aspdPct: 0.12 * l, movePct: 0.04 * l })
    },

    /* ---------------- 柱哥 ---------------- */
    {
      id: "zhu_arch",
      owner: "zhu",
      name: "架构评审",
      icon: "评",
      type: "weapon",
      rarity: "epic",
      max: 5,
      flavor: "先把图画对，再谈实现。",
      desc: "架构蓝图伤害 <b>+16%</b>，调用链传导 <b>+15%</b>，链路距离 <b>+8%</b>。",
      mods: (l) => ({ dmgPct: 0.16 * l, archPower: 0.15 * l, archRangePct: 0.08 * l })
    },
    {
      id: "zhu_orb",
      owner: "zhu",
      name: "节点扩容",
      icon: "环",
      type: "passive",
      rarity: "epic",
      max: 3,
      flavor: "节点不够就加节点，架构不够就加架构。",
      desc: "架构星环节点 <b>+1</b>，激光伤害 <b>+20%</b>。",
      mods: (l) => ({ orbCount: l, orbLaserPct: 0.2 * l })
    },
    {
      id: "zhu_doc",
      owner: "zhu",
      name: "文档输出",
      icon: "档",
      type: "weapon",
      rarity: "rare",
      max: 5,
      flavor: "文档写得好，节点转得快。",
      desc: "攻击速度 <b>+14%</b>，星环激光伤害 <b>+15%</b>。",
      mods: (l) => ({ aspdPct: 0.14 * l, orbLaserPct: 0.15 * l })
    },
    {
      id: "zhu_brz",
      owner: "zhu",
      name: "BRZ 调校",
      icon: "车",
      type: "ultimate",
      rarity: "rare",
      max: 4,
      flavor: "不改车，只调技能。",
      desc: "「BRZ 下班」持续 <b>+0.8 秒</b>，撞击伤害 <b>+15%</b>。",
      mods: (l) => ({ ultDuration: 0.8 * l, carPowerPct: 0.15 * l })
    },
    {
      id: "zhu_up",
      owner: "zhu",
      name: "向上管理",
      icon: "上",
      type: "survival",
      rarity: "epic",
      max: 4,
      flavor: "领导问什么，先答“收到”，再想怎么办。",
      desc: "最大生命 <b>+16</b>，受到伤害降低 <b>3%</b>，节点重建速度 <b>+10%</b>。",
      mods: (l) => ({ maxHp: 16 * l, drPct: 0.03 * l, orbRespawnPct: 0.1 * l })
    },

    /* ---------------- 通用 ---------------- */
    {
      id: "g_keyboard",
      owner: "all",
      name: "键盘侠",
      icon: "键",
      type: "general",
      rarity: "common",
      max: 6,
      flavor: "现实中唯唯诺诺，键盘上重拳出击。",
      desc: "攻击速度 <b>+12%</b>。",
      mods: (l) => ({ aspdPct: 0.12 * l })
    },
    {
      id: "g_toilet",
      owner: "all",
      name: "带薪如厕",
      icon: "冲",
      type: "general",
      rarity: "common",
      max: 5,
      flavor: "一天八次，一次二十分钟，是门艺术。",
      desc: "移动速度 <b>+6%</b>，冲刺冷却 <b>-7%</b>。",
      mods: (l) => ({ movePct: 0.06 * l, dashCdPct: 0.07 * l })
    },
    {
      id: "g_armor",
      owner: "all",
      name: "摸鱼护甲",
      icon: "甲",
      type: "general",
      rarity: "common",
      max: 6,
      flavor: "只要我缩得够低，KPI 就打不到我。",
      desc: "最大生命 <b>+18</b>，并立即回复 <b>18</b> 点生命。",
      mods: (l) => ({ maxHp: 18 * l })
    },
    {
      id: "g_coffee",
      owner: "all",
      name: "咖啡续命",
      icon: "啡",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "冰美式是打工人的静脉注射。",
      desc: "每秒回复 <b>0.35</b> 点生命。",
      mods: (l) => ({ regen: 0.35 * l })
    },
    {
      id: "g_seen",
      owner: "all",
      name: "已读不回",
      icon: "已",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "不是没看到，是看到了不想回。",
      desc: "穿透 <b>+1</b>，弹道速度 <b>+6%</b>。",
      mods: (l) => ({ pierce: l, projSpeedPct: 0.06 * l })
    },
    {
      id: "g_bigger",
      owner: "all",
      name: "格局打开",
      icon: "格",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "把格局打开，工位就显得没那么小了。",
      desc: "技能范围 <b>+10%</b>，拾取范围 <b>+12%</b>。",
      mods: (l) => ({ areaPct: 0.1 * l, pickup: 12 * l })
    },
    {
      id: "g_crit",
      owner: "all",
      name: "暴击学",
      icon: "暴",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "只要暴击够多，总有一次能打中老板的痛点。",
      desc: "暴击率 <b>+5%</b>，暴击伤害 <b>+12%</b>。",
      mods: (l) => ({ crit: 0.05 * l, critMult: 0.12 * l })
    },
    {
      id: "g_pick",
      owner: "all",
      name: "顺手牵羊",
      icon: "顺",
      type: "general",
      rarity: "common",
      max: 5,
      flavor: "公司的纸，公司的笔，公司的电。",
      desc: "拾取范围 <b>+30%</b>，经验获取 <b>+8%</b>。",
      mods: (l) => ({ pickup: 30 * l, xpPct: 0.08 * l })
    },
    {
      id: "g_calm",
      owner: "all",
      name: "情绪稳定",
      icon: "稳",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "情绪稳定，是职场最贵的技能。",
      desc: "受到伤害降低 <b>5%</b>。",
      mods: (l) => ({ drPct: 0.05 * l })
    },
    {
      id: "g_arbitration",
      owner: "all",
      name: "劳动仲裁",
      icon: "仲",
      type: "general",
      rarity: "rare",
      max: 4,
      flavor: "你碰我一下，我记你一辈子。",
      desc: "反伤 <b>+25%</b>。",
      mods: (l) => ({ thornsPct: 0.25 * l })
    },
    {
      id: "g_xp",
      owner: "all",
      name: "摸鱼心得",
      icon: "鱼",
      type: "general",
      rarity: "common",
      max: 6,
      flavor: "摸鱼不是偷懒，是高效能量回收。",
      desc: "经验获取 <b>+12%</b>。",
      mods: (l) => ({ xpPct: 0.12 * l })
    },
    {
      id: "g_luck",
      owner: "all",
      name: "锦鲤附体",
      icon: "鲤",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "转发这条锦鲤，下周需求减半。",
      desc: "闪避 <b>+3.5%</b>。",
      mods: (l) => ({ dodge: 0.035 * l })
    },
    {
      id: "g_intern",
      owner: "all",
      name: "实习生",
      icon: "实",
      type: "general",
      rarity: "epic",
      max: 3,
      flavor: "便宜、好用、充满热情，而且还没学会反抗。",
      desc: "召唤 <b>1 名实习生</b>环绕你自动射击，最多 3 名。",
      mods: (l) => ({ internLvl: l })
    },
    {
      id: "g_politics",
      owner: "all",
      name: "办公室政治",
      icon: "政",
      type: "general",
      rarity: "common",
      max: 6,
      flavor: "干活的不如写 PPT 的，写 PPT 的不如汇报的。",
      desc: "全部伤害 <b>+10%</b>。",
      mods: (l) => ({ dmgPct: 0.1 * l })
    },
    {
      id: "g_shield",
      owner: "all",
      name: "背锅侠",
      icon: "锅",
      type: "general",
      rarity: "epic",
      max: 4,
      flavor: "锅我背，但我会先套个盾。",
      desc: "每 12 秒获得 <b>22 点</b>护盾，可抵挡伤害。",
      mods: (l) => ({ shieldHp: 22 * l })
    },
    {
      id: "g_meteor",
      owner: "all",
      name: "空降领导",
      icon: "空",
      type: "general",
      rarity: "epic",
      max: 5,
      flavor: "领导从天而降，带着新的 KPI。",
      desc: "每 10 秒召唤一次咖啡流星，砸向怪群；每级伤害提升。",
      mods: (l) => ({ meteorLvl: l })
    },
    {
      id: "g_comp",
      owner: "all",
      name: "精神损失费",
      icon: "费",
      type: "general",
      rarity: "common",
      max: 5,
      flavor: "精神受损，理应赔偿。",
      desc: "每击杀 <b>10</b> 只怪物回复 <b>1</b> 点生命。",
      mods: (l) => ({ healOnKill: 0.1 * l })
    },
    {
      id: "g_pua",
      owner: "all",
      name: "反向 PUA",
      icon: "反",
      type: "general",
      rarity: "rare",
      max: 3,
      flavor: "“你这个需求，我觉得还可以再想想。”",
      desc: "附近怪物移动速度降低 <b>8%</b>。",
      mods: (l) => ({ slowAuraPct: 0.08 * l })
    },
    {
      id: "g_paid",
      owner: "all",
      name: "带薪摸鱼",
      icon: "薪",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "工资照发，鱼照摸。",
      desc: "必杀充能速度 <b>+10%</b>，必杀伤害 <b>+8%</b>。",
      mods: (l) => ({ ultChargePct: 0.1 * l, ultPowerPct: 0.08 * l })
    },
    {
      id: "g_efficiency",
      owner: "all",
      name: "降本增效",
      icon: "效",
      type: "general",
      rarity: "common",
      max: 8,
      flavor: "降本增效，先从你的加班费开始。",
      desc: "全部伤害 <b>+7%</b>，经验获取 <b>+7%</b>。",
      mods: (l) => ({ dmgPct: 0.07 * l, xpPct: 0.07 * l })
    },
    {
      id: "g_review",
      owner: "all",
      name: "需求评审",
      icon: "评",
      type: "general",
      rarity: "common",
      max: 5,
      flavor: "这个需求评审一下，下个版本再说。",
      desc: "弹道体积 <b>+15%</b>，伤害 <b>+5%</b>。",
      mods: (l) => ({ projSizePct: 0.15 * l, dmgPct: 0.05 * l })
    },
    {
      id: "g_up",
      owner: "all",
      name: "向上管理",
      icon: "上",
      type: "general",
      rarity: "rare",
      max: 5,
      flavor: "把老板管理好，比把代码写好重要。",
      desc: "伤害 <b>+8%</b>，受到伤害 <b>-3%</b>。",
      mods: (l) => ({ dmgPct: 0.08 * l, drPct: 0.03 * l })
    }
  ];

  const FALLBACK_CARD = {
    id: "g_truth",
    owner: "all",
    name: "摸鱼真谛",
    icon: "摸",
    type: "general",
    rarity: "legend",
    max: 99,
    flavor: "只要我不努力，就没有人能利用我。",
    desc: "全部伤害 <b>+5%</b>，最大生命 <b>+5</b>，经验 <b>+3%</b>。",
    mods: (l) => ({ dmgPct: 0.05 * l, maxHp: 5 * l, xpPct: 0.03 * l })
  };

  const ENEMY_TYPES = {
    bug: {
      id: "bug",
      name: "需求虫",
      short: "需求",
      hp: 11,
      speed: 76,
      radius: 13,
      damage: 5,
      xp: 1,
      coin: 0.4,
      art: "bug",
      split: 0
    },
    bat: {
      id: "bat",
      name: "邮件蝠",
      short: "邮件",
      hp: 9,
      speed: 112,
      radius: 11,
      damage: 5,
      xp: 1,
      coin: 0.4,
      art: "bat",
      erratic: true
    },
    ghost: {
      id: "ghost",
      name: "会议幽灵",
      short: "会议",
      hp: 24,
      speed: 58,
      radius: 15,
      damage: 8,
      xp: 2,
      coin: 0.6,
      art: "ghost",
      phase: true
    },
    printer: {
      id: "printer",
      name: "打印机怪",
      short: "打印机",
      hp: 48,
      speed: 38,
      radius: 18,
      damage: 9,
      xp: 3,
      coin: 0.8,
      art: "printer",
      ranged: 290,
      fireRate: 2.5
    },
    zombie: {
      id: "zombie",
      name: "咖啡僵尸",
      short: "咖啡",
      hp: 72,
      speed: 44,
      radius: 18,
      damage: 11,
      xp: 3,
      coin: 0.9,
      art: "zombie"
    },
    exploder: {
      id: "exploder",
      name: "自爆测试虫",
      short: "自爆",
      hp: 20,
      speed: 88,
      radius: 13,
      damage: 6,
      xp: 2,
      coin: 0.5,
      art: "exploder",
      explode: true
    },
    elite: {
      id: "elite",
      name: "背锅侠",
      short: "精英",
      hp: 280,
      speed: 52,
      radius: 27,
      damage: 15,
      xp: 30,
      coin: 8,
      art: "elite",
      elite: true,
      charge: true
    },
    boss: {
      id: "boss",
      name: "周报吞噬者",
      short: "BOSS",
      hp: 2600,
      speed: 40,
      radius: 46,
      damage: 20,
      xp: 120,
      coin: 40,
      art: "boss",
      elite: true,
      boss: true,
      ranged: 0
    },
    okr: {
      id: "okr",
      name: "OKR 吞星者",
      short: "最终 BOSS",
      hp: 2400,
      speed: 44,
      radius: 50,
      damage: 26,
      xp: 220,
      coin: 70,
      art: "okr",
      elite: true,
      boss: true,
      ranged: 0
    }
  };

  const FLOORS = [
    {
      id: 1,
      code: "1F",
      name: "需求沼泽",
      short: "需求沼泽",
      subtitle: "这里的需求会繁殖，先清一千个再说。",
      intro: "需求池已经溢出，走廊里全是“小改动”。你的任务很简单：物理清理一千个。",
      mod: "部门减益：需求池溢出",
      modDesc: "怪物数量更多，但血量较低。",
      color: "#b68cff",
      color2: "#7ee0b8",
      palette: {
        floor: "#252138",
        floor2: "#2c2742",
        wall: "#171425",
        wall2: "#201b31",
        rug: "#43325f",
        accent: "#b68cff",
        accent2: "#7ee0b8",
        light: "#ffd7a1",
        prop: "#3b3352",
        prop2: "#514668",
        neon: "#ff7ba9"
      },
      weights: { bug: 0.55, bat: 0.24, ghost: 0.21 },
      hpMul: 1.12,
      dmgMul: 0.95,
      speedMul: 1,
      spawnMul: 1.1,
      eliteEvery: 110,
      eliteTypes: ["elite"],
      boss: null,
      resultLine: "需求池已清空。明天还会满的。",
      tip: "优先升级穿透和攻速，需求虫会排队来送。"
    },
    {
      id: 2,
      code: "2F",
      name: "代码丛林",
      short: "代码丛林",
      subtitle: "祖传代码在跑，没有人知道为什么。",
      intro: "服务器在咆哮，日志在喷火。打印机怪和邮件蝠已经占领了工位。请在一千只 Bug 把生产环境搞崩之前清理它们。",
      mod: "部门减益：祖传代码失控",
      modDesc: "怪物移速 +12%，远程打印机变多。",
      color: "#5fa8ff",
      color2: "#65e0a0",
      palette: {
        floor: "#1b2638",
        floor2: "#202d42",
        wall: "#101725",
        wall2: "#172033",
        rug: "#26445c",
        accent: "#5fa8ff",
        accent2: "#65e0a0",
        light: "#bfe9ff",
        prop: "#293a50",
        prop2: "#354b66",
        neon: "#6fe6ff"
      },
      weights: { bug: 0.32, bat: 0.18, ghost: 0.16, printer: 0.19, exploder: 0.15 },
      hpMul: 1.5,
      dmgMul: 1.08,
      speedMul: 1.13,
      spawnMul: 1.15,
      eliteEvery: 104,
      eliteTypes: ["elite"],
      boss: null,
      resultLine: "祖传代码暂时不报错了。暂时。",
      tip: "远程怪会停在远处放纸团，冲刺过去拆了它。"
    },
    {
      id: 3,
      code: "3F",
      name: "测试炼狱",
      short: "测试炼狱",
      subtitle: "测试环境又崩了，这次真的不是你的锅。",
      intro: "测试服遍地自爆虫，咖啡僵尸在工位间游荡。这一层的关键词是：别站在爆炸里。",
      mod: "部门减益：测试环境崩溃",
      modDesc: "自爆虫数量大增，怪物血量提升。",
      color: "#ff9868",
      color2: "#ffd166",
      palette: {
        floor: "#2a2024",
        floor2: "#33262a",
        wall: "#1b1216",
        wall2: "#25191e",
        rug: "#59312f",
        accent: "#ff9868",
        accent2: "#ffd166",
        light: "#ffd0a8",
        prop: "#433035",
        prop2: "#5a4145",
        neon: "#ffb35c"
      },
      weights: { bug: 0.2, ghost: 0.14, printer: 0.17, zombie: 0.19, exploder: 0.3 },
      hpMul: 1.9,
      dmgMul: 1.22,
      speedMul: 1.17,
      spawnMul: 1.21,
      eliteEvery: 100,
      eliteTypes: ["elite"],
      boss: null,
      resultLine: "测试环境绿了，大家都不敢相信。",
      tip: "自爆虫死亡会爆炸，击杀后立刻换位置。"
    },
    {
      id: 4,
      code: "4F",
      name: "会议迷宫",
      short: "会议迷宫",
      subtitle: "每一扇门后面，都是一个不想参加的会。",
      intro: "会议室像迷宫一样复制，会议幽灵从每个角落飘出来。每隔一段时间，地板会亮起会议邀请，不去也得去——所以记得躲开红圈。",
      mod: "部门减益：强制参会",
      modDesc: "定期出现会议邀请轰炸圈；远程怪增多。",
      color: "#66d9d0",
      color2: "#ff9bbd",
      palette: {
        floor: "#1f3033",
        floor2: "#263a3d",
        wall: "#111d20",
        wall2: "#19282c",
        rug: "#2c5154",
        accent: "#66d9d0",
        accent2: "#ff9bbd",
        light: "#d3fff8",
        prop: "#2f494c",
        prop2: "#3d5d60",
        neon: "#79ffe9"
      },
      weights: { ghost: 0.27, bat: 0.19, printer: 0.2, zombie: 0.14, exploder: 0.1, bug: 0.1 },
      hpMul: 2.3,
      dmgMul: 1.38,
      speedMul: 1.21,
      spawnMul: 1.27,
      eliteEvery: 95,
      eliteTypes: ["elite"],
      boss: null,
      hazard: "meeting",
      resultLine: "会议纪要已归档，没有人被拉去开会。",
      tip: "红圈出现后 1.3 秒爆炸；别贪输出，先走位。"
    },
    {
      id: 5,
      code: "5F",
      name: "顶层办公室",
      short: "顶层办公室",
      subtitle: "KPI 怪兽就在里面，门没锁。",
      intro: "电梯先停在第五层。周报吞噬者正在用别人的加班时间筑巢。老板不在，可能去团建了。清完这一千只，还有更高的楼层等着你。",
      mod: "部门减益：KPI 决战",
      modDesc: "全怪物强化；950 击杀时周报吞噬者登场。",
      color: "#ffd166",
      color2: "#ff7e8e",
      palette: {
        floor: "#2a2430",
        floor2: "#332c39",
        wall: "#19151f",
        wall2: "#241d2b",
        rug: "#5c3b32",
        accent: "#ffd166",
        accent2: "#ff7e8e",
        light: "#ffeab8",
        prop: "#413648",
        prop2: "#594a62",
        neon: "#ffcf70"
      },
      weights: { bug: 0.16, bat: 0.14, ghost: 0.2, printer: 0.16, zombie: 0.17, exploder: 0.17 },
      hpMul: 2.8,
      dmgMul: 1.52,
      speedMul: 1.25,
      spawnMul: 1.34,
      eliteEvery: 90,
      eliteTypes: ["elite"],
      boss: "boss",
      bossAt: 950,
      resultLine: "周报吞噬者被归档。电梯继续上升。",
      tip: "周报吞噬者会召唤弹幕，留好冲刺和必杀。"
    },
    {
      id: 6,
      code: "6F",
      name: "数据中台",
      short: "数据中台",
      subtitle: "指标在打架，口径还没统一。",
      intro: "数据看板全红了，口径一天三变：日活、月活，还有领导随口说的那个数。中台的报表怪已经爬满工位，先把它们清理成一份能用的明细。",
      mod: "部门减益：口径不一",
      modDesc: "远程报表怪增多，怪物血量与伤害明显提升。",
      color: "#5fd0e0",
      color2: "#ffd166",
      palette: {
        floor: "#182b33",
        floor2: "#1e353e",
        wall: "#0d1a20",
        wall2: "#14252c",
        rug: "#24505c",
        accent: "#5fd0e0",
        accent2: "#ffd166",
        light: "#c8f7ff",
        prop: "#27424b",
        prop2: "#335662",
        neon: "#6fe6ff"
      },
      weights: { printer: 0.24, ghost: 0.18, zombie: 0.18, exploder: 0.16, bat: 0.14, bug: 0.1 },
      hpMul: 3.3,
      dmgMul: 1.66,
      speedMul: 1.27,
      spawnMul: 1.4,
      eliteEvery: 86,
      eliteTypes: ["elite"],
      boss: null,
      resultLine: "口径终于对齐了。下周还会再变的。",
      tip: "报表怪会在远处齐射，先拆掉它们再清杂兵。"
    },
    {
      id: 7,
      code: "7F",
      name: "架构重构",
      short: "架构重构",
      subtitle: "服务拆成了微服务，人合并成了一个人。",
      intro: "系统正在重构，会议幽灵和自爆虫一起来凑热闹。组织架构调整的红圈会突然盖下来，记得提前撤。",
      mod: "部门减益：架构重组",
      modDesc: "定期降下大范围「组织架构调整」轰炸；自爆虫与会议幽灵增多。",
      color: "#a78bfa",
      color2: "#5fd0e0",
      palette: {
        floor: "#221d33",
        floor2: "#2a2440",
        wall: "#130f1f",
        wall2: "#1c172b",
        rug: "#453463",
        accent: "#a78bfa",
        accent2: "#5fd0e0",
        light: "#e0d4ff",
        prop: "#352c4e",
        prop2: "#473b66",
        neon: "#c9a6ff"
      },
      weights: { ghost: 0.2, exploder: 0.24, bat: 0.18, printer: 0.16, zombie: 0.12, bug: 0.1 },
      hpMul: 3.85,
      dmgMul: 1.8,
      speedMul: 1.3,
      spawnMul: 1.46,
      eliteEvery: 82,
      eliteTypes: ["elite"],
      boss: null,
      hazard: "restructure",
      resultLine: "服务拆完了，人还没合并完。",
      tip: "架构调整红圈很大，出现后立刻离开中心。"
    },
    {
      id: 8,
      code: "8F",
      name: "安全合规",
      short: "安全合规",
      subtitle: "审计不是为了发现问题，是为了证明你没问题。",
      intro: "合规审计组进驻工位，打印机怪开始批量打印证据。审计圈又小又快，别站在原地输出。",
      mod: "部门减益：合规审计",
      modDesc: "审计圈高频落下；远程与精英怪物更多。",
      color: "#7ee0a8",
      color2: "#ffd166",
      palette: {
        floor: "#1d2a25",
        floor2: "#24342e",
        wall: "#0f1a16",
        wall2: "#17251f",
        rug: "#355742",
        accent: "#7ee0a8",
        accent2: "#ffd166",
        light: "#d8ffe8",
        prop: "#2a4236",
        prop2: "#3a5a49",
        neon: "#8bffc4"
      },
      weights: { printer: 0.24, ghost: 0.2, zombie: 0.18, exploder: 0.16, bat: 0.12, bug: 0.1 },
      hpMul: 4.45,
      dmgMul: 1.95,
      speedMul: 1.33,
      spawnMul: 1.52,
      eliteEvery: 78,
      eliteTypes: ["elite"],
      boss: null,
      hazard: "audit",
      resultLine: "审计通过。证据链里没有你。",
      tip: "审计圈间隔很短，保持移动比站桩更安全。"
    },
    {
      id: 9,
      code: "9F",
      name: "预算风暴",
      short: "预算风暴",
      subtitle: "预算被砍了，怪没被砍。",
      intro: "预算冻结通知贴满走廊，自爆虫和咖啡僵尸却越聚越多。这一层的关键词是：省着打，但别省冲刺。",
      mod: "部门减益：预算冻结",
      modDesc: "「预算冻结」轰炸圈频繁出现；自爆虫与咖啡僵尸成群。",
      color: "#6fa8ff",
      color2: "#ff8d6b",
      palette: {
        floor: "#1e2433",
        floor2: "#262e40",
        wall: "#101520",
        wall2: "#191f2c",
        rug: "#3a4159",
        accent: "#6fa8ff",
        accent2: "#ff8d6b",
        light: "#d8e8ff",
        prop: "#2e374c",
        prop2: "#3f4b64",
        neon: "#7fb8ff"
      },
      weights: { exploder: 0.26, zombie: 0.22, printer: 0.18, bat: 0.14, ghost: 0.12, bug: 0.08 },
      hpMul: 5.1,
      dmgMul: 2.1,
      speedMul: 1.36,
      spawnMul: 1.58,
      eliteEvery: 74,
      eliteTypes: ["elite"],
      boss: null,
      hazard: "budget",
      resultLine: "预算没批下来，怪倒是清完了。",
      tip: "预算圈会连着落，提前规划一条冲刺路线。"
    },
    {
      id: 10,
      code: "10F",
      name: "天台办公室",
      short: "天台办公室",
      subtitle: "终极 OKR 就在天台，老板已经等你很久了。",
      intro: "最后一层。天台风很大，OKR 吞星者正在把所有人的目标吸进它的星环。清完这一千只，再把最终 BOSS 按进周报，你就能准时下班。",
      mod: "部门减益：终极 OKR",
      modDesc: "全怪物极限强化；900 击杀时 OKR 吞星者登场。",
      color: "#ffd166",
      color2: "#ff6b78",
      palette: {
        floor: "#2a1f2e",
        floor2: "#342638",
        wall: "#19101c",
        wall2: "#24162a",
        rug: "#5c2f3a",
        accent: "#ffd166",
        accent2: "#ff6b78",
        light: "#ffe2b0",
        prop: "#433047",
        prop2: "#5a415f",
        neon: "#ffcf70"
      },
      weights: { bug: 0.14, bat: 0.14, ghost: 0.18, printer: 0.18, zombie: 0.18, exploder: 0.18 },
      hpMul: 5.8,
      dmgMul: 2.26,
      speedMul: 1.4,
      spawnMul: 1.64,
      eliteEvery: 70,
      eliteTypes: ["elite"],
      boss: "okr",
      bossAt: 900,
      resultLine: "你把 OKR 吞星者拍进周报，按下了发送。",
      tip: "最终 BOSS 会召唤裁员圈和弹幕，留好必杀与冲刺。"
    }
  ];

  const NICKNAMES = {
    yi: ["易公子", "易·标准化", "流程の化身", "副职但很忙", "流程手册批发商", "易总（副）", "SOP战神", "知识库管理员"],
    rui: ["瑞哥儿", "需求粉碎机", "全栈打工人", "上线不睡觉", "一个人产线", "瑞·全干", "发版仙人", "全栈の神"],
    ji: ["吉哥", "会议终结者", "脚本仙人", "后勤大总管", ".NET 隐士", "吉·总管", "咖啡驱动", "自动化杂活王"],
    peng: ["彭总", "彭·总助", "SKILL 督办员", "大哥的人", "每周五见", "彭副总", "法相本相", "上面有人的男人"],
    bin: ["彬哥哥", "Java 猛男", "B 罩杯后端", "来试一下", "刚结婚", "对象工厂", "Spring 胸肌", "健身房卷王"],
    tian: ["天翼", "AI 智能体", "大数据老兵", "阅女无数", "怕老婆", "矩阵管理员", "求生欲拉满", "相册清空者"],
    jie: ["杰哥", "一条龙", "三宝爸", "杰哥不要", "智能体工程师", "需求终结者", "交付仙人", "保持距离"],
    lai: ["赖工", "辣条飞刀", "实施一条龙", "加班狂", "肝帝", "凌晨上线", "交付中心", "再等十分钟"],
    zhu: ["柱哥", "架构师", "前研发 Leader", "下班有安排", "架构星环", "调用链", "改稿", "准点下班"]
  };

  const RANDOM_NICKS = [
    "摸鱼冠军", "带薪拉屎", "周报刺客", "工位幽灵", "需求终结者", "下班冲锋手",
    "咖啡续命人", "会议逃兵", "键盘上的神", "KPI 克星", "电梯战神", "打印机克星",
    "已读不回", "周一恐惧症", "工位盆栽", "办公室传说"
  ];

  const DEATH_QUOTES = [
    "“我以为我是来摸鱼的，结果鱼摸了我。”",
    "“周报还没写，人先没了。”",
    "“这个需求，下辈子再做吧。”",
    "“帮我跟老板说，我在对接需求。”",
    "“我的工位，记得帮我浇水。”",
    "“不是我不努力，是怪太多了。”"
  ];

  const FLOOR_QUOTES = {
    1: ["“需求池已清空。明天还会满的。”", "“这一层扫干净了，可以假装在工作。”"],
    2: ["“祖传代码暂时不报错了。暂时。”", "“能跑就别动，这是本层最高指导原则。”"],
    3: ["“测试环境绿了，大家都不敢相信。”", "“这次真的不是你的锅。”"],
    4: ["“会议纪要已归档，没有人被拉去开会。”", "“散会。终于散会了。”"],
    5: ["“周报吞噬者被归档。电梯继续上升。”", "“今天还没到下班。”"],
    6: ["“口径终于对齐了。下周还会再变的。”", "“数据是准的，只是没人信。”"],
    7: ["“服务拆完了，人还没合并完。”", "“微服务跑起来了，微管理也来了。”"],
    8: ["“审计通过。证据链里没有你。”", "“合规了，但不一定合理。”"],
    9: ["“预算没批下来，怪倒是清完了。”", "“降本增效，先降的是预算。”"],
    10: ["“你把 OKR 吞星者拍进周报，按下了发送。”", "“目标达成。这次是真的。”"]
  };

  const TIPS = [
    "攻击是全自动的，专心走位。",
    "升级三选一，优先堆攻速、穿透和范围。",
    "必杀充满会自动放，按 E 可以手动抢节奏。",
    "冲刺有无敌帧，穿过弹幕比绕路更安全。",
    "精英怪必掉咖啡，残血时别错过。",
    "每层 1000 只，第 5 层与第 10 层有部门级 Boss。",
    "易公子的「流程分支」能让手册分裂，瑞哥儿的「需求裂变」能让便签裂开。",
    "死亡会回到本层起点，等级和技能一起回滚。",
    "别在自爆虫尸体旁边发呆。"
  ];

  const VICTORY_LINES = [
    "你把 OKR 吞星者拍在了周报里，<br />并在下班前按下了发送。",
    "十层楼，一万只怪，<br />以及一个没有被拉进会议的下午。",
    "据说那天之后，<br />公司的打印机再也没卡过纸。"
  ];

  window.MOYU_DATA = {
    RARITY,
    CHARS,
    CARDS,
    FALLBACK_CARD,
    CARD_OWNER,
    CARD_TYPE,
    FLOORS,
    ENEMY_TYPES,
    NICKNAMES,
    RANDOM_NICKS,
    DEATH_QUOTES,
    FLOOR_QUOTES,
    TIPS,
    VICTORY_LINES,
    TARGET_KILLS: 1000,
    MAX_LEVEL: 45,
    AWAKEN_LEVEL: 24,
    FLOOR_COUNT: 10
  };
})();
