import type { Incident } from './decisions'

// Append only. Indices 0–7 belong to the proposals in decisions.ts.
// The two links below and the clock story point at stable save IDs.
export const encounters: Incident[] = [
  {
    // 8
    title: '黑匣子里的海',
    tag: '遗迹',
    body: '月背钻机挖出一枚比月球更古老的黑匣子。里面只有四分钟的潮声。第三分钟，有人在水下敲了三下。',
    choices: [
      {
        title: '用潮声反演海岸线',
        now: { energy: -22, science: -12 },
        later: { science: 54 },
        result: '潮声勾勒出一片从未在地球上出现过的大陆。海湾的轮廓是一串数字。',
        next: 9,
        risk: {
          success: 70,
          miss: { stability: -4 },
          text: '几千种海岸都能产生同一片回声。最后一块存储晶片也碎了。',
        },
      },
      { title: '把潮声送进失眠病房', now: { stability: 7, science: 8 } },
      { title: '封入无源档案库', now: { exposure: -8, energy: 14 } },
    ],
  },
  {
    // 9
    title: '潮汐密码',
    tag: '遗迹',
    sequel: true,
    body: '把黑匣子里那串数字排成日历，最后一天正是今天。实验室的每一杯水都在同步起伏。倒数还剩七分钟。',
    choices: [
      {
        title: '让整个阵列跟随潮汐振动',
        now: { energy: -35, exposure: 16 },
        later: { science: 88 },
        bonus: 'station',
        result: '第七分钟，水面映出了一张透镜蓝图。我们用它造出了新的引力天线。',
      },
      { title: '切断电源，保存最后一杯水', now: { science: 28, stability: 6, exposure: -12 } },
    ],
  },
  {
    // 10
    title: '第二个太阳',
    tag: '天象',
    body: '黎明时分，东方升起了两个太阳。冰晶尘带把阳光聚成一道细线，正缓慢扫过轨道电站。工程师只有一次机会调整镜面。',
    choices: [
      {
        title: '把焦点引入储能井',
        now: { matter: -25 },
        later: { energy: 115 },
        bonus: 'plant',
        result: '聚光束熔出了第一座天然聚变炉。夜半的城市亮如白昼。',
        risk: {
          success: 65,
          miss: { energy: -25, stability: -3 },
          text: '焦点偏移了半度。安全阀及时关闭，外层镜面全部蒸发。',
        },
      },
      { title: '折叠镜面，收集冰晶', now: { matter: 26, energy: -9 } },
    ],
  },
  {
    // 11
    title: '不可能的邮戳',
    tag: '异闻',
    body: '一名信使送来一袋纸质信件，邮戳早于第一艘星舰。收件人的身份证号全都有效，只是这些人还没有出生。',
    choices: [
      {
        title: '为未来的收件人保管信件',
        now: { matter: -14 },
        later: { stability: 5 },
        result: '二十年后，名单上的第一个孩子在月面城出生。信封从里面自己打开了。',
        next: 12,
      },
      { title: '交给历史学家做材料分析', now: { science: 23, stability: -2 } },
    ],
  },
  {
    // 12
    title: '收件人已出生',
    tag: '异闻',
    sequel: true,
    body: '信纸上只有一行字。“请让她自己选。”女孩刚满月，船厂与科学院都已发来终身聘书。',
    choices: [
      { title: '注销名单，把信交给家人', now: { stability: 10, exposure: -6 } },
      {
        title: '建立自愿参加的未来学研究所',
        now: { energy: -28, stability: -3 },
        later: { science: 72 },
        result: '年轻的研究员证明，那些信写下的仅仅是一种可能。',
      },
    ],
  },
  {
    // 13
    title: '雪线以外',
    tag: '天象',
    body: '一颗彗星擦过太阳，尾部露出数千枚空心金属球。它们每隔十一秒相互碰撞一次，声音恰好组成一段圆舞曲。',
    choices: [
      {
        title: '按节拍捕获整群金属球',
        now: { energy: -26 },
        later: { matter: 78, science: 23 },
        result: '机械臂跟上了节拍。空心球的外壳能在真空中自行焊合。',
        risk: { success: 60, miss: { matter: -14 }, text: '节拍在最后一刻反转，金属球带走了两副机械臂。' },
      },
      { title: '留下乐谱，放它们离去', now: { science: 12, stability: 6 } },
    ],
  },
  {
    // 14
    title: '远行者的盲点',
    tag: '航行',
    when: 'probe',
    body: '地面团队复查出厂记录，发现远航探测器的导航星表少了一颗星。同批次的备用机在模拟器里画出了一个闭合的圆。',
    choices: [
      {
        title: '用备用机重演完整航程',
        now: { energy: -24 },
        later: { science: 53 },
        result: '误差来自一颗高速自行星。导航团队修订了母星星表。',
      },
      { title: '拆解备用机，保留原始记录', now: { matter: 24, science: 8 } },
    ],
  },
  {
    // 15
    title: '有人在数我们的灯',
    tag: '暴露',
    when: 'exposed',
    body: '一名学生用公开光谱推算出了地球各大城市的作息时间。如果她能做到，别人也能。市长们要求今晚给出答复。',
    choices: [
      { title: '将城市照明错峰运行', now: { energy: -18, stability: -4, exposure: -32 } },
      {
        title: '用轨道反射镜伪造昼夜',
        now: { matter: -36 },
        later: { exposure: -45, science: 20 },
        result: '从远处看，地球的夜景已经混入极光。',
        risk: { success: 75, miss: { exposure: 12 }, text: '反射镜产生了规律的闪烁，反倒让地球更醒目了。' },
      },
    ],
  },
  {
    // 16
    title: '静默合唱',
    tag: '静默',
    when: 'silent',
    body: '停播后的第一个音乐节，几十万人把手放在同一根输水管上。振动传遍整座城，却没有一丝电波离开大气层。',
    choices: [
      { title: '把管网延伸到地下避难所', now: { matter: -18, stability: 12 } },
      {
        title: '交给声学实验室研究',
        now: { energy: -14 },
        later: { science: 40, exposure: -8 },
        result: '声学小组用管壁传振替代了数百台无线中继器。',
      },
    ],
  },
  {
    // 17
    title: '他们的第一个笑话',
    tag: '接触',
    when: 'contact',
    body: '译员重新读了一遍已经收到的外星回信。有一句话在所有语法规则下都不成立，直到有人试着把它当作笑话。',
    choices: [
      {
        title: '允许喜剧演员参与翻译',
        now: { science: -12 },
        later: { stability: 12, science: 54 },
        result: '笑点在于把时间当作一种颜色。词典厚了整整一倍。',
        risk: { success: 80, miss: { stability: -6 }, text: '那其实是一句悼词。翻译委员会公开道歉。' },
      },
      { title: '保留两套译本', now: { science: 18, stability: 3 } },
    ],
  },
  {
    // 18
    title: '两种故乡',
    tag: '殖民',
    when: 'colony',
    body: '母星的档案馆收到了殖民者留下的第一本辞典。“故乡”一词有两种写法。现在必须决定哪一种印进地球的课本。',
    choices: [
      { title: '用两种文字重印课本', now: { matter: -24, stability: 12, science: 15 } },
      {
        title: '出资建立殖民史口述档案',
        now: { energy: -16 },
        later: { population: 2, science: 35 },
        result: '老船员的故事让更多家庭选择加入太空城。',
      },
    ],
  },
  {
    // 19
    title: '失去影子的船坞',
    tag: '舰队',
    when: 'guard',
    body: '一次例行演习中，整座船坞在雷达上消失了十七秒。值班军官坚持认为，这和一名焊工搭错的电缆有关。',
    choices: [
      {
        title: '在无人船坞复现故障',
        now: { energy: -30, matter: -25 },
        later: { exposure: -20 },
        bonus: 'guard',
        result: '焊工亲手接好了最后一根电缆。首艘试验护卫舰离开船坞。',
        risk: {
          success: 70,
          miss: { energy: -15 },
          text: '供电线烧断了。试验队找到了故障原因，却没能再现隐身现象。',
        },
      },
      { title: '把十七秒的记录交给大学', now: { science: 30 } },
    ],
  },
  {
    // 20
    title: '方舟里的空房间',
    tag: '方舟',
    when: 'nomad',
    body: '清点舱室时发现一道没有编号的门。门后是按一比一还原的旧地球街道，面包店里还留着最后一份酵母。',
    choices: [
      { title: '重开面包店', now: { energy: -16, stability: 14 } },
      {
        title: '留下街牌，把房间改成温室',
        now: { matter: -20 },
        later: { population: 2, energy: 48 },
        result: '第一次收获时，园丁把新麦磨成了面粉。',
      },
    ],
  },
  {
    // 21
    title: '最后一场雨',
    tag: '方舟',
    when: 'nomad',
    body: '方舟的水循环系统需要排空一座蓄水池。孩子们问，能不能让水从舱顶落下来。他们只在电影里见过雨。',
    choices: [
      { title: '让每座舱室都下五分钟雨', now: { energy: -20, stability: 16 } },
      { title: '让水流通过微型涡轮', now: { energy: 42, stability: -3 } },
    ],
  },
  {
    // 22
    title: '独醒的船员',
    tag: '方舟',
    when: 'nomad',
    body: '一位轮值船员比其他人早醒了九年。他独自在舷窗边画完了整片星空，最后一张图上有个位置每天都在变。',
    choices: [
      {
        title: '借用主机复原他的手绘星图',
        now: { energy: -15 },
        later: { science: 52, energy: 60 },
        result: '那个光点是一团富氢星云，收集器已经充满。',
        risk: { success: 70, miss: { stability: -2 }, text: '移动的星星是舷窗夹层里的一粒冰。' },
      },
      { title: '在休眠舱外举办画展', now: { stability: 9 } },
    ],
  },
  {
    // 23
    title: '恒星窃贼',
    tag: '巨构',
    when: 'dyson',
    body: '采能环每小时都少交付整整一秒的电力。查账查到最后，去向是一套早已停用的天文计算机。它还在算一道题。',
    choices: [
      {
        title: '再给它二十年',
        now: { energy: -65 },
        later: { science: 114 },
        result: '天文计算机终于打印出答案。它给出了一种全新的引力解。',
      },
      { title: '抽回算力，封存进度', now: { energy: 54, exposure: -6 } },
    ],
  },
  {
    // 24
    title: '静止的秒针',
    tag: '异常',
    body: '小行星带一座旧钟站送回了连续一万张照片。星空在动，秒针却纹丝不动。照片中的检修员每次都在同一处回头。',
    choices: [
      {
        title: '从第一帧开始逐张比对',
        now: { science: -16 },
        later: { science: 30 },
        result: '每隔一千帧，他的嘴唇就会多张开一点。组合起来，他说出了一个数字。',
        next: 25,
      },
      { title: '把时钟误差用于导航校验', now: { science: 16, energy: 8 } },
    ],
  },
  {
    // 25
    title: '第六次循环',
    tag: '异常',
    sequel: true,
    body: '检修员说的是“六”。观测员把第六帧单独放大，玻璃上倒映出的竟是这间控制室。桌上放着一张写满数字的纸。',
    choices: [
      {
        title: '照着数字运行反演程序',
        now: { energy: -32, exposure: 9 },
        later: { science: 90 },
        result: '程序解开了钟站全部的历史记录。第六帧里，检修员笑了。',
        risk: {
          success: 55,
          miss: { stability: -6 },
          text: '程序只输出了六个零。此后每台屏幕上都多出了一枚停摆的秒针。',
        },
      },
      { title: '在桌上留一张空白纸', now: { stability: 9, exposure: -14 } },
    ],
  },
  {
    title: '光束里的盲区',
    tag: '守灯',
    beaconRemaining: 60,
    body: '灯塔的主瓣遮住了预警雷达。四十年来，每天都有九秒钟，整条防线只能靠肉眼辨认星空。船厂提交了一份紧急改装方案。',
    choices: [
      {
        title: '改装两用工程船',
        now: { matter: -32, energy: -12 },
        later: { stability: 5 },
        bonus: 'guard',
        result: '第一艘护卫舰接替盲区值守。从此，灯塔有了第二双眼睛。',
      },
      { title: '招募民间观测员', now: { science: 24, stability: 6 } },
    ],
  },
  {
    title: '留给地球的最后一格',
    tag: '守灯',
    beaconRemaining: 30,
    body: '档案即将封卷，最后一格只能装下一份记录。有人带来地球上每一种语言的晚安，也有人带来一场从未公开的避难演习。',
    choices: [
      { title: '收录所有人的晚安', now: { stability: 12 } },
      {
        title: '公开地下城的生存手册',
        now: { science: -15 },
        later: { stability: 22, population: 2 },
        result: '工程图传遍了每一座地下城。灯塔最后十年，新生儿的名字又写满了墙。',
      },
    ],
  },
]
