import { atom } from 'jotai'
import type { Properties } from '@remake/core'

export type StatKey = Exclude<keyof Properties, 'age'>

export interface DilemmaOption {
    id: string
    label: string
    subtitle: string
    /** Optional stat threshold that grants the favorable branch */
    checkStat?: StatKey
    checkMin?: number
    effectPass: Partial<Record<StatKey, number>>
    outcomePass: string
    /** Fallback if threshold is not met (if omitted, always uses effectPass) */
    effectFail?: Partial<Record<StatKey, number>>
    outcomeFail?: string
}

export interface LifeDilemma {
    id: string
    minAge: number
    maxAge: number
    chapter: string
    title: string
    prompt: string
    options: [DilemmaOption, DilemmaOption, DilemmaOption]
}

export interface ChoiceRecord {
    age: number
    logIdx: number
    dilemmaTitle: string
    optionLabel: string
    outcomeText: string
    deltas: Partial<Record<StatKey, number>>
}

/** Persistent per-run history of mid-life player decisions */
export const choiceHistoryAtom = atom<ChoiceRecord[]>([])

export const LIFE_DILEMMAS: LifeDilemma[] = [
    // --- 童年时光 (4 ~ 11岁) ---
    {
        id: 'child_study_craft',
        minAge: 4,
        maxAge: 8,
        chapter: '童年时光',
        title: '老屋阁楼的储物箱',
        prompt: '午后翻找老屋储物箱时，你发现了三件长辈留下的旧物：一摞插图丰富的科普百科、一副少儿运动沙袋护腕，还有一只装满零钱的记账铁盒。你最想研究哪一样？',
        options: [
            {
                id: 'book',
                label: '安静翻阅百科全书',
                subtitle: '沉浸阅读思考，锻炼早期理解力',
                effectPass: { intelligence: 2, spirit: 1 },
                outcomePass: '你把整套百科翻得滚瓜烂熟，思维愈发敏锐，连老师都惊叹你举一反三。',
            },
            {
                id: 'wrist',
                label: '每天晨跑锻炼体能',
                subtitle: '绕着街巷坚持晨练，增强体质',
                effectPass: { strength: 2 },
                outcomePass: '铜护腕磨出了薄茧，但你的体格比同龄孩子结实了一大圈，寒冬也不再染疾。',
            },
            {
                id: 'abacus',
                label: '拨算钱匣铜元',
                subtitle: '跟着掌柜学记账理财，初窥商道',
                checkStat: 'intelligence',
                checkMin: 5,
                effectPass: { money: 2, intelligence: 1 },
                outcomePass: '你不仅摸清了复利账目，还用零花钱倒腾贴画赚到了人生第一桶小金库。',
                effectFail: { money: 1 },
                outcomeFail: '账本看得半懂不懂，不过你还是学会了把压岁钱严严实实攒进陶罐。',
            },
        ],
    },
    {
        id: 'child_stray_friend',
        minAge: 7,
        maxAge: 11,
        chapter: '放学雨巷',
        title: '雨巷迷途的转学生',
        prompt: '暴雨倾盆的放学路上，班里新来的孤僻转学生摔伤在泥水巷口，书包散落一地，而你手里正攥着赶去参加才艺选拔的准考证。',
        options: [
            {
                id: 'help',
                label: '背他去街角医馆',
                subtitle: '放弃选拔，倾力相助结下深厚羁绊',
                effectPass: { charm: 2, spirit: 2 },
                outcomePass: '你浑身湿透将他送到医馆。多年后你们成了生死之交，这份仁厚也让你口碑远扬。',
            },
            {
                id: 'both',
                label: '托付门房后飞奔赴考',
                subtitle: '急中生智两全其美（需体魄 ≥ 6）',
                checkStat: 'strength',
                checkMin: 6,
                effectPass: { charm: 1, intelligence: 2, spirit: 1 },
                outcomePass: '你请熟悉的药铺掌柜照料同学，随后冒雨狂奔压哨进场，一举夺得少年组头名！',
                effectFail: { strength: -1, spirit: 1 },
                outcomeFail: '你两边奔波体力透支染了风寒，虽迟到了半场，但对方一直记着你的善意。',
            },
            {
                id: 'exam',
                label: '专心赴考争取出线',
                subtitle: '把握难得晋升席位，心无旁骛',
                effectPass: { intelligence: 2, spirit: -1 },
                outcomePass: '你顺利拿下选拔优胜，但回想起雨巷里的背影，心底多少留下一丝怅然。',
            },
        ],
    },
    {
        id: 'child_summer_camp',
        minAge: 9,
        maxAge: 13,
        chapter: '暑假计划',
        title: '长夏三岔的邀约',
        prompt: '漫长暑假来临，家里给你摆出三条去处：随远房表叔去海岛渔村历练、报名少年奥赛封闭集训，或是登台参加全市少儿主持选拔。',
        options: [
            {
                id: 'island',
                label: '远赴海岛赶海历练',
                subtitle: '风吹日晒搏击风浪，体魄与心境大增',
                effectPass: { strength: 2, spirit: 1 },
                outcomePass: '两个月礁石潜泳与拉网劳作，让你练出一身黝黑精悍的筋骨与开阔胸襟。',
            },
            {
                id: 'olympiad',
                label: '闭关攻坚奥赛难题',
                subtitle: '挑战高阶数理思维（智力 ≥ 6 获大奖）',
                checkStat: 'intelligence',
                checkMin: 6,
                effectPass: { intelligence: 3, money: 1 },
                outcomePass: '你在压轴题上写出惊艳解法，捧回金奖奖杯与一笔丰厚奖学金！',
                effectFail: { intelligence: 1, spirit: -1 },
                outcomeFail: '题海战术熬得头昏脑涨，虽未摘牌，逻辑功底倒也扎实了不少。',
            },
            {
                id: 'stage',
                label: '登台锤炼谈吐风采',
                subtitle: '直面聚光灯与千人观众，重塑气场',
                effectPass: { charm: 2, spirit: 1 },
                outcomePass: '从怯场到谈笑风生，你在舞台上脱胎换骨，举手投足愈发自信从容。',
            },
        ],
    },

    // --- 鲜衣少年 (13 ~ 21岁) ---
    {
        id: 'teen_highschool_path',
        minAge: 14,
        maxAge: 18,
        chapter: '青春分水岭',
        title: '深夜天台的志愿书',
        prompt: '升学分流前夜，教导主任劝你走稳妥的重点理科班，美术与编程社团的朋友却邀你合伙参加全国青年创客大赛，家里则暗示可以送你去海外预科。',
        options: [
            {
                id: 'science',
                label: '深耕重点学府正统科班',
                subtitle: '稳扎稳打夯实学术根基',
                effectPass: { intelligence: 2, spirit: 1 },
                outcomePass: '三年寒窗苦读让你打下极其扎实的理论体系，成绩稳居年级前列。',
            },
            {
                id: 'maker',
                label: '组队冲击全国创客大赛',
                subtitle: '以实战作品搏击黑马保送（需智力 ≥ 7）',
                checkStat: 'intelligence',
                checkMin: 7,
                effectPass: { intelligence: 2, money: 2, charm: 1 },
                outcomePass: '你们熬夜打磨的原型作品惊艳全场，不仅拿下特等奖金，更获顶尖名校破格录取！',
                effectFail: { intelligence: 1, spirit: -1 },
                outcomeFail: '主板在路演前夕烧毁，遗憾止步省赛，但这段热血经历让你眼界大开。',
            },
            {
                id: 'abroad',
                label: '申请海外游学交换',
                subtitle: '开拓国际视野与人脉（需家境 ≥ 6）',
                checkStat: 'money',
                checkMin: 6,
                effectPass: { charm: 2, intelligence: 2, money: -1 },
                outcomePass: '异国求学让你精通多门语言，独立处事与跨文化交际能力突飞猛进。',
                effectFail: { money: -1, strength: 1 },
                outcomeFail: '经费吃紧只能半工半读端盘子补贴学费，虽然辛苦，却磨砺出极强韧性。',
            },
        ],
    },
    {
        id: 'teen_first_venture',
        minAge: 17,
        maxAge: 22,
        chapter: '大学创业',
        title: '大学宿舍的凌晨灵感',
        prompt: '大二深夜，你和室友随手写出的独立小工具突然在论坛爆火，三天涌入十万用户。一家大厂开价买断源码，风险投资人却递来名片邀你休学创业。',
        options: [
            {
                id: 'sell',
                label: '果断高价买断落袋为安',
                subtitle: '稳拿人生第一笔丰厚启动金，继续学业',
                effectPass: { money: 2, spirit: 1 },
                outcomePass: '交割款到账那天，你给父母换了新家电，自己也拥有了从容规划未来的底气。',
            },
            {
                id: 'startup',
                label: '组建团队融资独立运营',
                subtitle: '孤注一掷搏击时代风口（需智力 ≥ 7）',
                checkStat: 'intelligence',
                checkMin: 7,
                effectPass: { money: 4, charm: 1, strength: -1 },
                outcomePass: '产品迭代一路高歌猛进，两年内完成A轮融资，你成了校园传奇创业者！',
                effectFail: { money: -1, intelligence: 2, spirit: -1 },
                outcomeFail: '竞品疯狂补贴围剿，公司撑了一年半无奈清盘，但你攒下了宝贵的实战技术。',
            },
            {
                id: 'opensource',
                label: '彻底开源回馈技术社区',
                subtitle: '不逐短期铜臭，赢取行业声望与名企邀约',
                effectPass: { charm: 2, intelligence: 2 },
                outcomePass: '项目斩获上万星标，国内外顶尖实验室与架构师纷纷向你抛来橄榄枝。',
            },
        ],
    },
    {
        id: 'teen_confession_crossroad',
        minAge: 18,
        maxAge: 23,
        chapter: '毕业站台',
        title: '毕业列车发车前十分钟',
        prompt: '毕业季的站台上，暗恋多年的同窗即将登上远赴北方的列车。汽笛长鸣，各自前程似锦却天各一方，你握着那封写了又改的信笺。',
        options: [
            {
                id: 'confess',
                label: '追上车窗坦诚倾诉心意',
                subtitle: '不留青春遗憾（颜值 ≥ 6 缔结良缘）',
                checkStat: 'charm',
                checkMin: 6,
                effectPass: { charm: 2, spirit: 3 },
                outcomePass: '对方眼眶微红笑着点头，原来彼此心意早已相通，一段跨越山海的佳话就此开启。',
                effectFail: { spirit: 1, charm: 1 },
                outcomeFail: '对方温柔地收下信笺道了珍重。虽未同行，这份坦荡让你彻底释怀。',
            },
            {
                id: 'follow',
                label: '当场改签车票奔赴同城',
                subtitle: '为爱孤身闯荡陌生大都会',
                effectPass: { spirit: 2, money: -1, strength: 1 },
                outcomePass: '你在陌生北方城市从地下室打拼起步，爱与孤勇催生出惊人的闯劲。',
            },
            {
                id: 'keep',
                label: '将信折好微笑挥手道别',
                subtitle: '藏起儿女情长，全力奔赴各自山海',
                effectPass: { intelligence: 1, money: 1 },
                outcomePass: '列车远去，你将全部精力投入事业深造，把那段青涩岁月封存在记忆深处。',
            },
        ],
    },

    // --- 青年立业 (23 ~ 37岁) ---
    {
        id: 'youth_career_offer',
        minAge: 23,
        maxAge: 29,
        chapter: '初入职场',
        title: '案头三封录用函',
        prompt: '步入社会的关键节点，你面前同时摆着三份截然不同的前程：薪资翻倍却昼夜连轴转的投行/大厂核心组、清闲安稳的体制内研究院，以及远赴新兴海外市场的拓荒岗。',
        options: [
            {
                id: 'bigtech',
                label: '闯入高薪高压核心战场',
                subtitle: '以肝换金快速积累资本（需体魄 ≥ 6）',
                checkStat: 'strength',
                checkMin: 6,
                effectPass: { money: 3, intelligence: 1, spirit: -1 },
                outcomePass: '凭着过人精力你扛住了高强度攻坚，三年连跳两级，存款迅速突破同龄人天花板。',
                effectFail: { money: 2, strength: -2, spirit: -1 },
                outcomeFail: '账户余额涨得飞快，但体检报告亮起数盏红灯，发际线也悄然上移。',
            },
            {
                id: 'institute',
                label: '入职清幽研究院深耕',
                subtitle: '朝九晚五潜心治学，颐养身心',
                effectPass: { intelligence: 2, spirit: 2 },
                outcomePass: '规律作息与纯粹的学术氛围让你神清气爽，接连发表数篇极具分量的论文。',
            },
            {
                id: 'frontier',
                label: '主动请缨远赴海外拓荒',
                subtitle: '高风险高回报，独当一面执掌一方',
                checkStat: 'charm',
                checkMin: 6,
                effectPass: { money: 3, charm: 2 },
                outcomePass: '你凭出色手腕迅速打开当地政商局面，三年后作为最年轻的区域掌舵人衣锦还乡。',
                effectFail: { money: 1, strength: 1 },
                outcomeFail: '水土不服加上市场动荡，好在你咬牙稳住了基本盘，历练出一身江湖阅历。',
            },
        ],
    },
    {
        id: 'youth_property_wave',
        minAge: 26,
        maxAge: 34,
        chapter: '时代潮汐',
        title: '老城拆迁与新兴风口',
        prompt: '城市规划风声四起，手里刚攒下一笔积蓄的你面临资产抉择：买下老城区带院子的旧宅自住、重仓押注新兴科技股权，还是全部投入个人深造与环球考察？',
        options: [
            {
                id: 'courtyard',
                label: '购入老城小院安家置业',
                subtitle: '居有定所，静候旧城改造红利',
                effectPass: { money: 2, spirit: 2 },
                outcomePass: '你在小院栽竹煮茶安居乐业，数年后地铁线恰好设站街口，资产稳步翻番！',
            },
            {
                id: 'equity',
                label: '重仓新兴硬科技原始股',
                subtitle: '以眼光博取十倍回报（需智力 ≥ 8）',
                checkStat: 'intelligence',
                checkMin: 8,
                effectPass: { money: 5, spirit: 1 },
                outcomePass: '你精准看穿技术路线拐点，标的公司三年后成功敲钟上市，身家一举跃迁！',
                effectFail: { money: -2, spirit: -1 },
                outcomeFail: '行业泡沫破裂估值腰斩，这堂昂贵的投资课让你学会了敬畏市场周期。',
            },
            {
                id: 'self',
                label: '游历四方访学名师大家',
                subtitle: '千金散尽投资眼界与格调',
                effectPass: { money: -1, intelligence: 2, charm: 2, spirit: 1 },
                outcomePass: '三年行万里路，你的谈吐格局与人脉圈层焕然一新，处处皆是新机缘。',
            },
        ],
    },
    {
        id: 'youth_whistleblower',
        minAge: 28,
        maxAge: 37,
        chapter: '良知天平',
        title: '深夜加密邮件里的黑幕',
        prompt: '你在核对核心项目数据时，意外发现上司篡改安全指标以骗取巨额补贴。对方暗示只要你签字背书，年底便提拔你为副总并分润干股。',
        options: [
            {
                id: 'expose',
                label: '保全证据实名越级揭发',
                subtitle: '坚守底线直面风暴（高魅力获业界力挺）',
                checkStat: 'charm',
                checkMin: 6,
                effectPass: { charm: 3, spirit: 3, money: 1 },
                outcomePass: '真相震动全行业！蛀虫落网后董事会破格由你接管重整，赢得满堂敬重。',
                effectFail: { spirit: 2, money: -1 },
                outcomeFail: '黑幕被成功叫停，你也主动辞职另起炉灶，虽历经波折但夜夜睡得坦荡安稳。',
            },
            {
                id: 'leave',
                label: '拒不签字并体面跳槽离场',
                subtitle: '君子不立危墙之下，全身而退',
                effectPass: { intelligence: 1, spirit: 1 },
                outcomePass: '半年后老东家东窗事发轰然崩塌，而你早已在新平台稳稳站住脚跟。',
            },
            {
                id: 'compromise',
                label: '默许签字换取晋升筹码',
                subtitle: '短期财富暴涨，却埋下心魔隐患',
                effectPass: { money: 3, spirit: -3, charm: -1 },
                outcomePass: '分红如约打入账户，但每逢审计风吹草动你都彻夜难眠，鬓角早早添了霜色。',
            },
        ],
    },

    // --- 中年沉浮 (36 ~ 58岁) ---
    {
        id: 'mid_crisis_pivot',
        minAge: 36,
        maxAge: 46,
        chapter: '中年转型',
        title: '行业寒冬的十字路口',
        prompt: '人到中年，所在传统行业遭遇技术变革冲击，部门面临大裁撤。猎头邀你降薪去新赛道从头带队，老部下劝你凑钱盘下工坊单干，家人则希望你退居二线顾家。',
        options: [
            {
                id: 'newtrack',
                label: '归零心态跨界杀入新赛道',
                subtitle: '放下身段二次进化（需智力 ≥ 7）',
                checkStat: 'intelligence',
                checkMin: 7,
                effectPass: { intelligence: 2, money: 3, spirit: 1 },
                outcomePass: '深厚经验结合前沿技术让你如鱼得水，短短两年便在新领域重回巅峰！',
                effectFail: { intelligence: 1, strength: -1 },
                outcomeFail: '跟一群二十出头的年轻人拼体力颇为吃力，好在凭借老辣经验稳住了阵脚。',
            },
            {
                id: 'workshop',
                label: '携老班底自立门户开工作室',
                subtitle: '小而美精品经营（需家境 ≥ 6 扛过账期）',
                checkStat: 'money',
                checkMin: 6,
                effectPass: { money: 3, charm: 2, spirit: 1 },
                outcomePass: '口碑相传之下订单络绎不绝，你们不必再看大公司脸色，活得自在又富足。',
                effectFail: { money: -1, spirit: -1, charm: 1 },
                outcomeFail: '甲方回款拖延让你几度垫资发薪，好在兄弟们齐心协力熬过了最冷的冬天。',
            },
            {
                id: 'family',
                label: '急流勇退回归家庭与养生',
                subtitle: '卸下名利重担，调养体魄陪伴至亲',
                effectPass: { strength: 2, spirit: 3, money: -1 },
                outcomePass: '每天晨练买菜、陪家人漫步江畔，多年紧绷的神经彻底舒展，气色年轻了十岁。',
            },
        ],
    },
    {
        id: 'mid_health_warning',
        minAge: 42,
        maxAge: 55,
        chapter: '身心警钟',
        title: '体检单与百亿大单撞期',
        prompt: '年度深度体检提示你心脉过劳亟需静养三个月，偏偏此时筹备三年的跨国合作进入最后谈判周，对手正虎视眈眈准备截胡。',
        options: [
            {
                id: 'retreat',
                label: '当即入院调养，放权副手代谈',
                subtitle: '千金难买安康，以信任换长远生机',
                effectPass: { strength: 3, spirit: 2 },
                outcomePass: '副手不负所托守住七成份额，而你彻底根除了旧疾隐患，换来后半生硬朗体魄。',
            },
            {
                id: 'remote',
                label: '山居疗养同时远程运筹帷幄',
                subtitle: '以智谋四两拨千斤（需智力 ≥ 7）',
                checkStat: 'intelligence',
                checkMin: 7,
                effectPass: { money: 2, strength: 1, intelligence: 1 },
                outcomePass: '你在竹林疗养院里每日只打两通关键电话，精准拿捏底牌顺利签下合约！',
                effectFail: { money: 1, strength: -1 },
                outcomeFail: '休养期间仍忍不住熬夜改方案，单子虽成了，身体恢复却慢了半拍。',
            },
            {
                id: 'push',
                label: '瞒下报告亲自飞赴谈判桌死磕',
                subtitle: '拿命搏取泼天富贵（损耗体魄）',
                effectPass: { money: 4, strength: -3, spirit: -1 },
                outcomePass: '你连续七十二小时滴水不漏拿下全额大单，庆功宴当晚却因虚脱被抬进病房。',
            },
        ],
    },
    {
        id: 'mid_protege_legacy',
        minAge: 46,
        maxAge: 59,
        chapter: '薪火相传',
        title: '狂傲门生的挑战书',
        prompt: '你一手提拔的得意门生羽翼渐丰，公开提出一套激进方案质疑你的成名方法论，业内众人都在看你会打压后辈还是成全青出于蓝。',
        options: [
            {
                id: 'support',
                label: '公开登台为他护航并注资试验',
                subtitle: '胸怀坦荡托举后浪，成就一代宗师名望',
                effectPass: { charm: 3, spirit: 2 },
                outcomePass: '新方案大获成功，门生在领奖台上向你深深鞠躬，业界尊你为真正的大师伯乐。',
            },
            {
                id: 'coauthor',
                label: '邀其闭门切磋融合两代绝学',
                subtitle: '新老合璧推陈出新（需智力 ≥ 6）',
                checkStat: 'intelligence',
                checkMin: 6,
                effectPass: { intelligence: 2, charm: 2, money: 2 },
                outcomePass: '你们联手补齐了激进方案的致命漏洞，合著成果成为行业未来十年的金科玉律！',
                effectFail: { spirit: 1, charm: 1 },
                outcomeFail: '两人争得面红耳赤各退一步，倒也碰撞出不少意想不到的新火花。',
            },
            {
                id: 'compete',
                label: '各自立下军令状赛马对决',
                subtitle: '宝刀未老正面迎战（需体魄 ≥ 6）',
                checkStat: 'strength',
                checkMin: 6,
                effectPass: { money: 2, strength: 1, spirit: 1 },
                outcomePass: '老骥伏枥志在千里！你用稳准狠的落地实绩赢下半子，门生亦心服口服。',
                effectFail: { strength: -1, spirit: -1 },
                outcomeFail: '熬夜比拼终究不敌年轻人的精力，虽惜败半筹，倒也看清了时代接力棒的方向。',
            },
        ],
    },

    // --- 桑榆晚景 (60岁+) ---
    {
        id: 'elder_wealth_legacy',
        minAge: 60,
        maxAge: 78,
        chapter: '退休生活',
        title: '半生积蓄的归处',
        prompt: '步入花甲之年，儿孙辈与故乡都在望着你的抉择：捐建故里书院泽被寒门、携老伴环游四海寻访山水名胜，还是设立家族信托稳固门楣？',
        options: [
            {
                id: 'academy',
                label: '捐资故里修缮藏书楼与义塾',
                subtitle: '散财积德流芳百世（需家境 ≥ 6）',
                checkStat: 'money',
                checkMin: 6,
                effectPass: { money: -2, charm: 4, spirit: 3 },
                outcomePass: '书院落成之日书声琅琅，乡梓为你立碑铭记，受助学子每年登门探望络绎不绝。',
                effectFail: { charm: 2, spirit: 2, money: -1 },
                outcomeFail: '你倾尽余力为村小添置了千册图书，孩子们纯真的笑脸让你心头无比温热。',
            },
            {
                id: 'voyage',
                label: '杖履远游踏遍五岳四海',
                subtitle: '趁腿脚康健看尽人间绝色，延年益寿',
                effectPass: { strength: 2, spirit: 3 },
                outcomePass: '登泰山观日出、泛扁舟游漓江，山水灵气涤荡胸怀，鹤发童颜步履生风。',
            },
            {
                id: 'trust',
                label: '稳健配置养老信托与医护',
                subtitle: '未雨绸缪厚植晚年保障',
                effectPass: { money: 2, strength: 1 },
                outcomePass: '每年稳健分红加上私人康养照料，让你的晚年生活从容体面、衣食无忧。',
            },
        ],
    },
    {
        id: 'elder_memoir_secret',
        minAge: 70,
        maxAge: 120,
        chapter: '晚年回忆录',
        title: '灯下回忆录的最后一章',
        prompt: '出版社编辑登门求取你的人生口述史。翻开尘封日记，早年的辉煌、隐秘的遗憾与独门心得历历在目，你决定如何落笔收尾？',
        options: [
            {
                id: 'truth',
                label: '秉笔直书一切成败得失',
                subtitle: '真挚坦荡直击人心，成就传世佳作',
                effectPass: { charm: 3, spirit: 2 },
                outcomePass: '这部毫无粉饰的自传感动了无数读者，成为当年洛阳纸贵的年度纪实经典。',
            },
            {
                id: 'craft',
                label: '倾囊整理毕生治学处世绝学',
                subtitle: '立言传世惠泽后学',
                effectPass: { intelligence: 3, charm: 1 },
                outcomePass: '你将一生经验凝练成册，被多所学府列为必读案头书，智慧薪火永续。',
            },
            {
                id: 'burn',
                label: '付之一笑焚稿煮茶赏梅',
                subtitle: '是非成败转头空，得大自在心境',
                effectPass: { spirit: 4, strength: 1 },
                outcomePass: '纸灰化作梅下春泥，你彻底放下世间虚名，心境澄明如镜，寿元绵长。',
            },
        ],
    },
]

export function pickDilemmaForAge(
    age: number,
    usedIds: Set<string>
): LifeDilemma | null {
    const candidates = LIFE_DILEMMAS.filter(
        d => age >= d.minAge && age <= d.maxAge && !usedIds.has(d.id)
    )
    if (candidates.length === 0) return null
    const idx = Math.floor(Math.random() * candidates.length)
    return candidates[idx] ?? null
}
