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
        speed: 212,
        damage: 17,
        interval: 0.78,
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
      hudQuote: "我拉个会。"
    }
  };

  const CARD_OWNER = {
    yi: "易公子 · 专属",
    rui: "瑞哥儿 · 专属",
    ji: "吉哥 · 专属",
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
      desc: "流程手册伤害 <b>+18%</b>，飞行速度提升，每 2 级穿透 <b>+1</b>。",
      mods: (l) => ({ dmgPct: 0.18 * l, pierce: Math.floor(l / 2), projSpeedPct: 0.06 * l })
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
      desc: "流程落地范围 <b>+12%</b>，持续 <b>+0.8 秒</b>；每 2 级增加 <b>1 个流程节点</b>。",
      mods: (l) => ({ ultRadiusPct: 0.12 * l, ultDuration: 0.8 * l, ultNodes: Math.floor(l / 2) })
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
      desc: "经验获取 <b>+15%</b>，最大生命 <b>+8</b>，升级时额外回复 <b>2 点生命</b>。",
      mods: (l) => ({ xpPct: 0.15 * l, maxHp: 8 * l, levelHeal: 2 * l })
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
      desc: "闪避 <b>+3%</b>；受击时有 <b>8%</b> 概率触发机制兜底，把伤害转给最近的怪物。",
      mods: (l) => ({ dodge: 0.03 * l, deflectChance: 0.08 * l })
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
      desc: "击杀时 <b>10%</b> 概率刷新普攻冷却，并有机会留下 <b>1 份复盘纪要</b>（可回复生命）。",
      mods: (l) => ({ resetChance: 0.1 * l, minuteDrop: 0.04 * l })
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
      desc: "需求飞刀伤害 <b>+10%</b>，每 2 级额外发射 <b>+1</b> 张便签。",
      mods: (l) => ({ dmgPct: 0.1 * l, projectiles: Math.floor(l / 2) })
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
      desc: "攻击速度 <b>+16%</b>，移动速度 <b>+5%</b>。",
      mods: (l) => ({ aspdPct: 0.16 * l, movePct: 0.05 * l })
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
      desc: "暴击率 <b>+6%</b>，暴击伤害 <b>+15%</b>；满级后暴击会引发小型代码爆炸。",
      mods: (l) => ({ crit: 0.06 * l, critMult: 0.15 * l, critExplode: l >= 5 ? 1 : 0 })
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
      desc: "「并行开发」触发概率 <b>+8%</b>，飞刀速度 <b>+8%</b>。",
      mods: (l) => ({ volleyChance: 0.08 * l, projSpeedPct: 0.08 * l })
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
      desc: "一键上线伤害 <b>+15%</b>，持续时间 <b>+0.7 秒</b>，期间攻速再 <b>+8%</b>。",
      mods: (l) => ({ ultPowerPct: 0.15 * l, ultDuration: 0.7 * l, ultAspdPct: 0.08 * l })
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
      hpMul: 1,
      dmgMul: 0.88,
      speedMul: 1,
      spawnMul: 1.08,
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
      hpMul: 1.32,
      dmgMul: 1,
      speedMul: 1.12,
      spawnMul: 1.12,
      eliteEvery: 105,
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
      hpMul: 1.7,
      dmgMul: 1.14,
      speedMul: 1.16,
      spawnMul: 1.18,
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
      hpMul: 2.05,
      dmgMul: 1.3,
      speedMul: 1.2,
      spawnMul: 1.24,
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
      intro: "最后一层。周报吞噬者正在用别人的加班时间筑巢。老板不在，可能去团建了。清完这一千只，你就能准时下班。",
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
      hpMul: 2.5,
      dmgMul: 1.44,
      speedMul: 1.24,
      spawnMul: 1.32,
      eliteEvery: 90,
      eliteTypes: ["elite"],
      boss: "boss",
      bossAt: 950,
      resultLine: "你把 KPI 怪兽拍进周报，按下了发送。",
      tip: "Boss 会召唤周报弹幕，留好冲刺和必杀。"
    }
  ];

  const NICKNAMES = {
    yi: ["易公子", "易·标准化", "流程の化身", "副职但很忙", "流程手册批发商", "易总（副）", "SOP战神", "知识库管理员"],
    rui: ["瑞哥儿", "需求粉碎机", "全栈打工人", "上线不睡觉", "一个人产线", "瑞·全干", "发版仙人", "全栈の神"],
    ji: ["吉哥", "会议终结者", "脚本仙人", "后勤大总管", ".NET 隐士", "吉·总管", "咖啡驱动", "自动化杂活王"]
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
    5: ["“你把 KPI 怪兽拍进周报，按下了发送。”", "“下班。今天真的下班。”"]
  };

  const TIPS = [
    "攻击是全自动的，专心走位。",
    "升级三选一，优先堆攻速、穿透和范围。",
    "必杀充满会自动放，按 E 可以手动抢节奏。",
    "冲刺有无敌帧，穿过弹幕比绕路更安全。",
    "精英怪必掉咖啡，残血时别错过。",
    "每层 1000 只，第 5 层有部门级 Boss。",
    "死亡会回到本层起点，等级和技能一起回滚。",
    "别在自爆虫尸体旁边发呆。"
  ];

  const VICTORY_LINES = [
    "你把 KPI 怪兽拍在了周报里，<br />并在下班前按下了发送。",
    "五层楼，五千只怪，<br />以及一个没有被拉进会议的下午。",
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
    MAX_LEVEL: 24,
    FLOOR_COUNT: 5
  };
})();
