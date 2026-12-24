import labData from './lab.js'
import projectsData from './projects.js'

export const ACHIEVEMENTS_ZH = {
    'Rolling Out from HQ': [ '驶离科考总站', '驾驶科考车驶出总站起降坪。' ],
    'Island Cartographer': [ '环岛测绘师', '勘测四季追风岛上的全部 <strong>13</strong> 个分区。' ],
    'Mission Briefing': [ '任务简报官', '在任务委派台查看全部 <strong>5</strong> 项气象科考委托。' ],
    'Atmospheric Scientist': [ '大气物理学家', '在气象模拟实验室查看全部 <strong>6</strong> 种气候预设。' ],
    'Into the Vortex': [ '深入龙卷风眼', '采集 EF4 龙卷风核心遥测数据并返回总站上传。' ],
    'All-Weather Courier': [ '全天候信标手', '在限时内完成跨分区气象信标接力巡检。' ],
    'Hydroplane Ace': [ '风暴湿地王牌', '在雷暴湿滑赛道条件下完成一圈标定计时。' ],
    'Field Ration': [ '野战补给', '收集 <strong>1</strong> 份热能曲奇补给。' ],
    'Supply Drop': [ '空投物资箱', '累计收集 <strong>10</strong> 份热能曲奇补给。' ],
    'Full Pantry': [ '满仓储备', '累计收集 <strong>100</strong> 份热能曲奇补给。' ],
    'Field Beacon Planted': [ '部署野战信标', '在岛上部署一枚持久化气象观测信标。' ],
    'Amphibious Recon': [ '两栖涉水勘测', '驾驶科考车驶入环岛海域测试底盘防水性能。' ],
    'Rollover Sensor': [ '倾覆传感器校准', '触发一次科考车底盘完全翻转。' ],
    'Forward Pitch Test': [ '前空翻姿态测试', '在空中完成一次干净的前空翻并四轮着陆。' ],
    'Backdraft Flip': [ '背风后空翻', '在空中完成一次干净的后空翻并四轮着陆。' ],
    'Hydraulic Calibration': [ '液压悬挂标定', '测试全部 4 组主动式液压悬挂作动器。' ],
    'Storm Siren': [ '风暴警报鸣笛', '鸣响科考车风暴警报喇叭 10 次。' ],
    'Hazard Clearance': [ '危险品排爆清理', '引爆清除岛上全部 <strong>20</strong> 个易爆燃料箱。' ],
    'Updraft Altitude': [ '上升气流跃升', '借助上升气流或跳跃达到 <strong>15 米</strong>高度。' ],
    'Barometric Strike': [ '全中测风瓶', '在前哨补给保龄球道打出一次全中（Strike）。' ],
    'Gale Force Cabin': [ '强风摧毁木屋', '撞倒前哨站旁的小木屋。' ],
    'Track Certified': [ '赛道认证车手', '在环岛测试赛道完成一整圈计时冲刺。' ],
    'Supercell Velocity': [ '超级单体极速', '在 <strong>30 秒</strong>内完成一圈环岛赛道计时。' ],
    'Cloud Telemetry Ranked': [ '云端遥测上榜', '在环岛赛道排行榜中记录一次有效圈速。' ],
    '24-Hour Watch': [ '昼夜连续观测', '在岛上完整经历一轮昼夜交替循环。' ],
    'First Kilometer': [ '首公里巡航', '在岛上累计行驶 1 公里。' ],
    'Cross-Island Patrol': [ '跨岛巡逻队', '在岛上累计行驶 10 公里。' ],
    'Veteran Storm Chaser': [ '资深追风科考员', '在岛上累计行驶 100 公里。' ],
    'Vortex Singularity': [ '风暴祭坛奇点', '驶入风暴祭坛中央的能量光柱。' ],
    'Eye of the EF4': [ '直面 EF4 风眼', '驶入活跃 EF4 龙卷风外围强引力漏斗区。' ],
    'Sub-Zero Front': [ '零下寒潮锋面', '在岛上亲历一次降雪天气。' ],
    'Squall Line': [ '飑线强降雨', '在岛上亲历一次强降雨天气。' ],
    '1.21 Gigawatts!': [ '12.1 亿瓦特雷击！', '在雷暴中被闪电正面击中一次。' ],
    'Hidden Cavern': [ '瀑布秘境溶洞', '探索岛屿瀑布后方的隐藏洞穴。' ],
    'Anemometer Drop': [ '风速风机投放', '在野战作业广场召唤一台测风涡轮风扇。' ],
    'Sector Reset': [ '分区物资重置', '通过总站篝火或系统选项重置岛屿动态物件。' ],
    'Totem Toppled': [ '推倒广场纪念碑', '撞倒野战作业广场上的雕像纪念碑。' ],
    'Retro Chassis Prototype': [ '经典原型车架', '输入秘籍序列解锁初代复古科考车涂装。' ],
    'Telemetry Inspector': [ '遥测工程面板', '打开实时工程调试面板（#debug）。' ]
}

export default
[
    [
        'landingLeave',
        'Rolling Out from HQ',
        'Drive out of the Field HQ landing zone.',
        1
    ],
    [
        'areas',
        'Island Cartographer',
        'Survey all <strong>13</strong> sectors across Storm Chasers Island.',
        13,
        true
    ],
    [
        'projects',
        'Mission Briefing',
        'Inspect all <strong>5</strong> expedition contracts at the Contracts Forge.',
        projectsData.length,
        true
    ],
    [
        'lab',
        'Atmospheric Scientist',
        'Inspect all <strong>6</strong> climate presets in the Weather Simulator Lab.',
        labData.length,
        true
    ],
    [
        'stormIntercept',
        'Into the Vortex',
        'Capture EF4 tornado core telemetry and upload it at Field HQ.',
        1
    ],
    [
        'beaconRelay',
        'All-Weather Courier',
        'Complete a multi-sector Seasonal Beacon Relay before time expires.',
        1
    ],
    [
        'circuitStormFinish',
        'Hydroplane Ace',
        'Finish a Storm Calibration lap on the wet supercell circuit.',
        1
    ],
    [
        'cookie',
        'Field Ration',
        'Collect <strong>1</strong> hot ration cookie.',
        1
    ],
    [
        'cookie',
        'Supply Drop',
        'Collect <strong>10</strong> ration cookies.',
        10
    ],
    [
        'cookie',
        'Full Pantry',
        'Collect <strong>100</strong> ration cookies.',
        100
    ],
    [
        'whisper',
        'Field Beacon Planted',
        'Deploy a persistent field warning beacon on the island.',
        1
    ],
    [
        'sea',
        'Amphibious Recon',
        'Test chassis waterproofing in the surrounding ocean.',
        1
    ],
    [
        'upsideDown',
        'Rollover Sensor',
        'Flip the research rover upside down.',
        1
    ],
    [
        'frontFlip',
        'Forward Pitch Test',
        'Land a clean front flip on all 4 wheels.',
        1
    ],
    [
        'backFlip',
        'Backdraft Flip',
        'Land a clean back flip on all 4 wheels.',
        1
    ],
    [
        'suspensions',
        'Hydraulic Calibration',
        'Test all 4 active hydraulic suspension actuators.',
        4
    ],
    [
        'honk',
        'Storm Siren',
        'Sound the rover horn 10 times.',
        10
    ],
    [
        'explosiveCrates',
        'Hazard Clearance',
        'Detonate all <strong>20</strong> volatile fuel crates on the island.',
        20,
        true
    ],
    [
        'goHigh',
        'Updraft Altitude',
        'Reach <strong>15 meters</strong> of altitude in an updraft or jump.',
        15
    ],
    [
        'strike',
        'Barometric Strike',
        'Score a clean strike at the recreation bowling lane.',
        1
    ],
    [
        'toiletDown',
        'Gale Force Cabin',
        'Knock down the wooden outpost cabin.',
        1
    ],
    [
        'circuitFinish',
        'Track Certified',
        'Complete a full timed lap at the Circuit Area.',
        1
    ],
    [
        'circuitFinishFast',
        'Supercell Velocity',
        'Complete a circuit lap in under <strong>30s</strong>.',
        1
    ],
    [
        'circuitLeaderboard',
        'Cloud Telemetry Ranked',
        'Record a lap time on the Circuit leaderboard.',
        1
    ],
    [
        'fullDay',
        '24-Hour Watch',
        'Observe a complete day-night cycle on the island.',
        1
    ],
    [
        'distanceDriven',
        'First Kilometer',
        'Drive 1 km across the island.',
        1
    ],
    [
        'distanceDriven',
        'Cross-Island Patrol',
        'Drive 10 km across the island.',
        10
    ],
    [
        'distanceDriven',
        'Veteran Storm Chaser',
        'Drive 100 km across the island.',
        100
    ],
    [
        'sacrifice',
        'Vortex Singularity',
        'Drive into the Storm Altar singularity beam.',
        1
    ],
    [
        'cataclysm',
        'Eye of the EF4',
        'Enter the high-gravity outer funnel of an active tornado.',
        1
    ],
    [
        'weatherSnow',
        'Sub-Zero Front',
        'Experience active snowfall on the island.',
        1
    ],
    [
        'weatherRain',
        'Squall Line',
        'Experience active rainfall on the island.',
        1
    ],
    [
        'lightning',
        '1.21 Gigawatts!',
        'Take a direct lightning strike during a storm.',
        1
    ],
    [
        'waterfall',
        'Hidden Cavern',
        'Explore behind the island waterfall.',
        1
    ],
    [
        'fan',
        'Anemometer Drop',
        'Deploy a wind turbine fan unit at the Field Ops Plaza.',
        1
    ],
    [
        'reset',
        'Sector Reset',
        'Reset island props via the HQ campfire or Options menu.',
        1
    ],
    [
        'statueDown',
        'Totem Toppled',
        'Knock over the plaza monument.',
        1
    ],
    [
        'konami',
        'Retro Chassis Prototype',
        'Unlock the classic rover body with the Konami sequence.',
        1
    ],
    [
        'debug',
        'Telemetry Inspector',
        'Open the live Tweakpane engineering inspector (#debug).',
        1
    ]
]
