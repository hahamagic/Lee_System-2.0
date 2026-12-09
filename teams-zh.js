/*!
 * 球队中英对照词典（主队 / 客队名称双语显示）。
 * 键为规范化后的英文名（小写、去重音符号、去空格与标点），值为中文常用译名。
 * 覆盖 39 个主流联赛的常见球队；查不到时界面只显示英文原名。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.OUTeams = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function normName(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss')
      .replace(/æ/g, 'ae').replace(/å/g, 'a').replace(/œ/g, 'oe')
      .replace(/[^a-z0-9]/g, '');
  }

  const D = {
    // 英超 / 英冠
    'arsenal': '阿森纳', 'astonvilla': '阿斯顿维拉', 'bournemouth': '伯恩茅斯', 'brentford': '布伦特福德', 'brighton': '布莱顿',
    'burnley': '伯恩利', 'chelsea': '切尔西', 'crystalpalace': '水晶宫', 'everton': '埃弗顿', 'fulham': '富勒姆',
    'leeds': '利兹联', 'leedsunited': '利兹联', 'liverpool': '利物浦', 'manchestercity': '曼城', 'mancity': '曼城',
    'manchesterunited': '曼联', 'manutd': '曼联', 'newcastle': '纽卡斯尔联', 'newcastleunited': '纽卡斯尔联',
    'nottinghamforest': '诺丁汉森林', 'sunderland': '桑德兰', 'tottenham': '热刺', 'westham': '西汉姆联',
    'wolves': '狼队', 'wolverhampton': '狼队', 'wolverhamptonwanderers': '狼队',
    'sheffieldunited': '谢菲尔德联', 'sheffieldutd': '谢菲尔德联', 'ipswich': '伊普斯维奇', 'leicestercity': '莱斯特城',
    'leicester': '莱斯特城', 'southampton': '南安普顿', 'luton': '卢顿', 'norwich': '诺维奇', 'watford': '沃特福德',
    'middlesbrough': '米德尔斯堡', 'sheffieldwednesday': '谢菲尔德星期三', 'bristolcity': '布里斯托尔城', 'coventry': '考文垂',
    'coventrycity': '考文垂', 'derbycounty': '德比郡', 'derby': '德比郡', 'hullcity': '赫尔城', 'millwall': '米尔沃尔',
    'preston': '普雷斯顿', 'prestonnorthend': '普雷斯顿', 'qpr': '女王公园巡游者', 'stokecity': '斯托克城', 'stoke': '斯托克城',
    'swansea': '斯旺西', 'swanseacity': '斯旺西', 'westbrom': '西布罗姆维奇', 'westbromwichalbion': '西布罗姆维奇',
    'wrexham': '雷克斯汉姆', 'blackburn': '布莱克本', 'blackburnrovers': '布莱克本', 'cardiffcity': '卡迪夫城', 'cardiff': '卡迪夫城',
    'huddersfield': '哈德斯菲尔德', 'portsmouth': '朴茨茅斯', 'plymouth': '普利茅斯', 'charlton': '查尔顿',
    'charltonathletic': '查尔顿', 'reading': '雷丁', 'birmingham': '伯明翰', 'birminghamcity': '伯明翰',

    // 西甲 / 西乙
    'realmadrid': '皇家马德里', 'barcelona': '巴塞罗那', 'atleticomadrid': '马德里竞技', 'athleticclub': '毕尔巴鄂竞技',
    'athleticbilbao': '毕尔巴鄂竞技', 'realbetis': '皇家贝蒂斯', 'realsociedad': '皇家社会', 'villarreal': '比利亚雷亚尔',
    'sevilla': '塞维利亚', 'valencia': '瓦伦西亚', 'girona': '赫罗纳', 'celtavigo': '塞尔塔', 'osasuna': '奥萨苏纳',
    'mallorca': '马略卡', 'getafe': '赫塔菲', 'rayovallecano': '巴列卡诺', 'alaves': '阿拉维斯', 'espanyol': '西班牙人',
    'elche': '埃尔切', 'levante': '莱万特', 'laspalmas': '拉斯帕尔马斯', 'leganes': '莱加内斯', 'valladolid': '巴拉多利德',
    'realvalladolid': '巴拉多利德', 'almeria': '阿尔梅里亚', 'cadiz': '加的斯', 'granada': '格拉纳达', 'cordoba': '科尔多瓦',
    'realoviedo': '奥维耶多', 'oviedo': '奥维耶多', 'sportinggijon': '希洪竞技', 'racingsantander': '桑坦德竞技',
    'deportivo': '拉科鲁尼亚', 'deportivolacoruna': '拉科鲁尼亚', 'huesca': '韦斯卡', 'burgos': '布尔戈斯',
    'eibar': '埃瓦尔', 'zaragoza': '萨拉戈萨', 'realzaragoza': '萨拉戈萨', 'tenerife': '特内里费', 'albacete': '阿尔瓦塞特',
    'mirandes': '米兰德斯', 'alcorcon': '阿尔科孔', 'malaga': '马拉加', 'cartagena': '卡塔赫纳', 'castellon': '卡斯特利翁',

    // 意甲 / 意乙
    'inter': '国际米兰', 'intermilan': '国际米兰', 'milan': 'AC米兰', 'acmilan': 'AC米兰', 'juventus': '尤文图斯',
    'napoli': '那不勒斯', 'roma': '罗马', 'asroma': '罗马', 'lazio': '拉齐奥', 'atalanta': '亚特兰大', 'fiorentina': '佛罗伦萨',
    'bologna': '博洛尼亚', 'torino': '都灵', 'udinese': '乌迪内斯', 'genoa': '热那亚', 'como': '科莫', 'parma': '帕尔马',
    'cagliari': '卡利亚里', 'lecce': '莱切', 'verona': '维罗纳', 'hellasverona': '维罗纳', 'empoli': '恩波利',
    'venezia': '威尼斯', 'monza': '蒙扎', 'sassuolo': '萨索洛', 'pisa': '比萨', 'cremonese': '克雷莫纳',
    'salernitana': '萨勒尼塔纳', 'frosinone': '弗罗西诺内', 'palermo': '巴勒莫', 'catanzaro': '卡坦扎罗', 'bari': '巴里',
    'reggiana': '雷吉亚纳', 'modena': '摩德纳', 'spezia': '斯佩齐亚', 'cesena': '切塞纳',

    // 德甲 / 德乙
    'bayernmunich': '拜仁慕尼黑', 'bayernmunchen': '拜仁慕尼黑', 'bayern': '拜仁慕尼黑', 'leverkusen': '勒沃库森',
    'bayerleverkusen': '勒沃库森', 'borussiadortmund': '多特蒙德', 'dortmund': '多特蒙德', 'rbleipzig': '莱比锡红牛',
    'leipzig': '莱比锡红牛', 'eintrachtfrankfurt': '法兰克福', 'frankfurt': '法兰克福', 'freiburg': '弗赖堡',
    'wolfsburg': '沃尔夫斯堡', 'mainz': '美因茨', 'mainz05': '美因茨', 'werderbremen': '云达不来梅', 'bremen': '云达不来梅',
    'hoffenheim': '霍芬海姆', '1899hoffenheim': '霍芬海姆', 'unionberlin': '柏林联合', 'stuttgart': '斯图加特',
    'hamburg': '汉堡', 'hsv': '汉堡', 'fckoln': '科隆', 'koln': '科隆', 'fccologne': '科隆', 'augsburg': '奥格斯堡',
    'stpauli': '圣保利', 'bochum': '波鸿', 'heidenheim': '海登海姆', 'darmstadt': '达姆施塔特', 'holsteinkiel': '荷尔斯泰因基尔',
    'kiel': '荷尔斯泰因基尔', 'schalke': '沙尔克04', 'schalke04': '沙尔克04', 'hertha': '柏林赫塔', 'herthabsc': '柏林赫塔',
    'nurnberg': '纽伦堡', 'hannover': '汉诺威96', 'hannover96': '汉诺威96', 'kaiserslautern': '凯泽斯劳滕',
    'fortunadusseldorf': '杜塞尔多夫', 'dusseldorf': '杜塞尔多夫', 'karlsruher': '卡尔斯鲁厄', 'karlsruhersc': '卡尔斯鲁厄',
    'greutherfurth': '菲尔特', 'furth': '菲尔特', 'paderborn': '帕德博恩', 'scpaderborn': '帕德博恩', 'magdeburg': '马格德堡',
    'elversberg': '埃弗斯贝格', 'bielefeld': '比勒费尔德', 'arminiabielefeld': '比勒费尔德', 'sandhausen': '桑德豪森',
    'ingolstadt': '因戈尔施塔特', 'regensburg': '雷根斯堡', 'jahnregensburg': '雷根斯堡', 'braunschweig': '布伦瑞克',
    'eintrachtbraunschweig': '布伦瑞克', '1860munich': '慕尼黑1860', 'munich1860': '慕尼黑1860', 'muenster': '普鲁士明斯特',
    'preussenmunster': '普鲁士明斯特', 'ulm': '乌尔姆', 'dresden': '德累斯顿迪纳摩', 'dynamodresden': '德累斯顿迪纳摩',
    'rostock': '罗斯托克', 'hansarostock': '罗斯托克', 'duisburg': '杜伊斯堡', 'fortunaduisburg': '杜伊斯堡',

    // 法甲 / 法乙
    'parissaintgermain': '巴黎圣日耳曼', 'psg': '巴黎圣日耳曼', 'marseille': '马赛', 'monaco': '摩纳哥', 'lille': '里尔',
    'lyon': '里昂', 'olympiquelyon': '里昂', 'nice': '尼斯', 'lens': '朗斯', 'rennes': '雷恩', 'strasbourg': '斯特拉斯堡',
    'toulouse': '图卢兹', 'nantes': '南特', 'auxerre': '欧塞尔', 'brest': '布雷斯特', 'lehavre': '勒阿弗尔',
    'angers': '昂热', 'metz': '梅斯', 'reims': '兰斯', 'saintetienne': '圣埃蒂安', 'lorient': '洛里昂', 'montpellier': '蒙彼利埃',
    'parisfc': '巴黎FC', 'troyes': '特鲁瓦', 'dunkerque': '敦刻尔克', 'bordeaux': '波尔多', 'caen': '卡昂', 'bastia': '巴斯蒂亚',
    'amiens': '亚眠', 'grenoble': '格勒诺布尔', 'guingamp': '甘冈', 'sochaux': '索肖', 'valenciennes': '瓦朗谢讷',
    'dijon': '第戎', 'rodez': '罗德兹', 'annecy': '阿讷西', 'clermont': '克莱蒙', 'clermontfoot': '克莱蒙', 'ajaccio': '阿雅克肖',
    'redstar': '红星', 'pau': '波城', 'laval': '拉瓦勒', 'nancy': '南锡',

    // 葡超
    'benfica': '本菲卡', 'porto': '波尔图', 'fcporto': '波尔图', 'sportingcp': '葡萄牙体育', 'sporting': '葡萄牙体育',
    'sportinglisbon': '葡萄牙体育', 'braga': '布拉加', 'scbraga': '布拉加', 'vitoriaguimaraes': '吉马良斯',
    'famalicao': '法马利康', 'moreirense': '莫雷伦塞', 'estoril': '埃斯托里尔', 'boavista': '博阿维斯塔',
    'santaclara': '圣克拉拉', 'rioave': '里奥阿维', 'gilvicente': '吉尔维森特', 'arouca': '阿罗卡',
    'casapia': '卡萨皮亚', 'estrelaamadora': '阿马多拉', 'estrela': '阿马多拉', 'nacional': '国民队',
    'nacionalmadeira': '国民队', 'farense': '法伦斯', 'aves': '阿维斯', 'tondela': '通德拉', 'alverca': '阿尔韦卡',
    'chaves': '沙维什', 'maritimo': '马里迪莫', 'pacosferreira': '费雷拉', 'vizela': '维泽拉', 'portimonense': '波尔蒂芒人',
    'leixoes': '莱雄伊什', 'torreense': '托伦塞', 'penafiel': '佩纳菲耶尔', 'oliveirense': '奥利维伦斯',

    // 荷甲
    'ajax': '阿贾克斯', 'psv': '埃因霍温', 'psveindhoven': '埃因霍温', 'feyenoord': '费耶诺德', 'az': '阿尔克马尔',
    'azalkmaar': '阿尔克马尔', 'twente': '特温特', 'fctwente': '特温特', 'utrecht': '乌得勒支', 'fcutrecht': '乌得勒支',
    'goaheadeagles': '前进之鹰', 'nec': '奈梅亨', 'necnijmegen': '奈梅亨', 'heerenveen': '海伦芬',
    'fortunasittard': '福图纳锡塔德', 'nacbreda': '布雷达', 'excelsior': '鹿特丹精英', 'excelsiorrotterdam': '鹿特丹精英',
    'groningen': '格罗宁根', 'fcgroningen': '格罗宁根', 'peczwolle': '兹沃勒', 'zwolle': '兹沃勒', 'spartarotterdam': '鹿特丹斯巴达',
    'spartarotterdam': '鹿特丹斯巴达', 'heracles': '赫拉克勒斯', 'heraclesalmelo': '赫拉克勒斯', 'telstar': '泰星', 'cambuur': '坎布尔',
    'volendam': '福伦丹', 'willemii': '威廉二世', 'willem2': '威廉二世', 'emmen': '埃门', 'almerecity': '阿尔梅勒城',
    'almerecityfc': '阿尔梅勒城', 'dordrecht': '多德雷赫特', 'mvv': '马斯特里赫特',

    // 比甲
    'clubbrugge': '布鲁日', 'brugge': '布鲁日', 'unionsaintgilloise': '圣吉尔联', 'unionsg': '圣吉尔联', 'union': '圣吉尔联',
    'anderlecht': '安德莱赫特', 'rscanderlecht': '安德莱赫特', 'genk': '亨克', 'krcgenk': '亨克', 'gent': '根特',
    'kaagent': '根特', 'antwerp': '安特卫普', 'royalantwerp': '安特卫普', 'standardliege': '标准列日', 'standard': '标准列日',
    'charleroi': '沙勒罗伊', 'sportingcharleroi': '沙勒罗伊', 'mechelen': '梅赫伦', 'kvmechelen': '梅赫伦',
    'westerlo': '韦斯特洛', 'cerclebrugge': '色格拉布鲁日', 'cercle': '色格拉布鲁日', 'ohleuven': '鲁汶', 'leuven': '鲁汶',
    'kortrijk': '科特赖克', 'kvkortrijk': '科特赖克', 'dender': '登德尔', 'lalouviere': '拉卢维埃',
    'sinttruiden': '圣图尔登', 'sinttruidense': '圣图尔登', 'liege': '列日', 'rfcliege': '列日', 'eupen': '欧本',
    'zulte': '聚尔特瓦勒海姆', 'zultewaregem': '聚尔特瓦勒海姆', 'lommel': '洛默尔', 'beveren': '贝弗伦',

    // 土超
    'galatasaray': '加拉塔萨雷', 'fenerbahce': '费内巴切', 'besiktas': '贝西克塔斯', 'trabzonspor': '特拉布宗体育',
    'basaksehir': '巴萨克赛希尔', 'istanbulbasaksehir': '巴萨克赛希尔', 'rizespor': '里泽斯堡', 'caykurrizespor': '里泽斯堡',
    'alanyaspor': '阿拉尼亚体育', 'antalyaspor': '安塔利亚体育', 'samsunspor': '萨姆松体育', 'gaziantep': '加济安泰普',
    'gazisehirgaziantep': '加济安泰普', 'konyaspor': '科尼亚体育', 'kasimpasa': '卡斯帕萨', 'eyupspor': '伊尤斯堡',
    'goztepe': '戈兹塔比', 'bodrumspor': '博德鲁姆体育', 'kayserispor': '开塞利体育', 'hatayspor': '哈塔伊体育',
    'adanademirspor': '阿达纳', 'pendikspor': '彭迪克体育', 'karagumruk': '卡拉古姆鲁克', 'fatihkaragumruk': '卡拉古姆鲁克',
    'sivasspor': '锡瓦斯体育', 'istanbulspor': '伊斯坦布尔体育', 'bandirmaspor': '班德尔马体育',

    // 瑞士超
    'youngboys': '伯尔尼年轻人', 'bscyoungboys': '伯尔尼年轻人', 'servette': '塞尔维特', 'zurich': '苏黎世', 'fczurich': '苏黎世',
    'lugano': '卢加诺', 'basel': '巴塞尔', 'fcbasel': '巴塞尔', 'stgallen': '圣加仑', 'luzern': '卢塞恩',
    'fcluzern': '卢塞恩', 'lausanne': '洛桑', 'winterthur': '温特图尔', 'grasshoppers': '苏黎世草蜢', 'grasshopper': '苏黎世草蜢',
    'yverdon': '伊韦尔东', 'sion': '锡永', 'thun': '图恩', 'aarau': '阿劳',

    // 奥甲
    'sturmgraz': '格拉茨风暴', 'redbullsalzburg': '萨尔茨堡红牛', 'salzburg': '萨尔茨堡红牛', 'rbsalzburg': '萨尔茨堡红牛',
    'rapidvienna': '维也纳快速', 'rapidwien': '维也纳快速', 'rapid': '维也纳快速', 'austriavienna': '奥地利维也纳',
    'austriawien': '奥地利维也纳', 'wolfsberger': '沃尔夫斯贝格', 'wolfsbergerac': '沃尔夫斯贝格', 'lask': '林茨',
    'lasklinz': '林茨', 'hartberg': '哈特贝格', 'blauweisslinz': '林茨蓝白', 'altach': '阿尔塔赫',
    'rheindorfaltach': '阿尔塔赫', 'lustenau': '奥地利卢斯滕瑙', 'austrialustenau': '奥地利卢斯滕瑙', 'grazerak': '格拉茨AK',
    'ried': '里德', 'svried': '里德',

    // 苏超
    'celtic': '凯尔特人', 'rangers': '格拉斯哥流浪者', 'glasgowrangers': '格拉斯哥流浪者', 'hearts': '哈茨',
    'heartofmidlothian': '哈茨', 'hibernian': '希伯尼安', 'aberdeen': '阿伯丁', 'dundeeunited': '邓迪联', 'motherwell': '马瑟韦尔',
    'kilmarnock': '基尔马诺克', 'stmirren': '圣米伦', 'rosscounty': '罗斯郡', 'dundee': '邓迪FC', 'dundeefc': '邓迪FC',
    'livingston': '利文斯顿', 'falkirk': '福尔柯克', 'stjohnstone': '圣约翰斯通',

    // 丹超
    'copenhagen': '哥本哈根', 'fccopenhagen': '哥本哈根', 'midtjylland': '中日德兰', 'fcmidtjylland': '中日德兰',
    'brondby': '布伦德比', 'brondbyif': '布伦德比', 'agf': '奥胡斯', 'agfaarhus': '奥胡斯', 'randers': '兰德斯',
    'randersfc': '兰德斯', 'silkeborg': '锡尔克堡', 'viborg': '维堡', 'viborgff': '维堡', 'nordsjaelland': '北西兰',
    'fcnordsjaelland': '北西兰', 'lyngby': '林比', 'lyngbybk': '林比', 'sonderjyske': '南日德兰', 'aab': '奥尔堡',
    'aalborg': '奥尔堡', 'vejle': '瓦埃勒', 'vejlebk': '瓦埃勒', 'fredericia': '弗雷德里西亚', 'horsens': '霍森斯',

    // 挪超
    'bodoglimt': '博德闪耀', 'bodo': '博德闪耀', 'molde': '莫尔德', 'rosenborg': '罗森博格', 'brann': '卑尔根烈焰',
    'viking': '维京', 'vikingfk': '维京', 'lillestrom': '利勒斯特罗姆', 'tromso': '特罗姆瑟', 'valerenga': '瓦勒伦加',
    'sarpsborg': '萨尔普斯堡', 'sarpsborg08': '萨尔普斯堡', 'hamkam': '哈姆卡姆', 'stromsgodset': '斯特罗姆加斯特',
    'odd': '奥德格伦兰', 'haugesund': '海于格松', 'sandefjord': '桑德菲尤尔', 'fredrikstad': '弗雷德里克斯塔',
    'bryne': '布赖恩', 'aalesund': '奥勒松', 'kfumoslo': '奥斯陆KFUM', 'kristiansund': '克里斯蒂安松',

    // 瑞超
    'malmo': '马尔默', 'malmoff': '马尔默', 'aik': '索尔纳AIK', 'djurgarden': '尤尔加登', 'djurgardensif': '尤尔加登',
    'hammarby': '哈马比', 'hacken': '赫根', 'bkhacken': '赫根', 'elfsborg': '埃尔夫斯堡', 'ifelfsborg': '埃尔夫斯堡',
    'mjallby': '米亚尔比', 'sirius': '天狼星', 'gais': '加尔斯', 'degerfors': '德格福什', 'halmstad': '哈尔姆斯塔德',
    'halmstadsbk': '哈尔姆斯塔德', 'norrkoping': '诺尔雪平', 'ifknorrkoping': '诺尔雪平', 'brommapojkarna': '布洛马波卡纳',
    'kalmar': '卡尔马', 'kalmarff': '卡尔马', 'varnamo': '韦纳穆',

    // 俄超
    'zenit': '泽尼特', 'zenitstpetersburg': '泽尼特', 'cska': '莫斯科中央陆军', 'cskamoscow': '莫斯科中央陆军',
    'spartakmoscow': '莫斯科斯巴达克', 'spartak': '莫斯科斯巴达克', 'lokomotivmoscow': '莫斯科火车头', 'lokomotiv': '莫斯科火车头',
    'dynamomoscow': '莫斯科迪纳摩', 'krasnodar': '克拉斯诺达尔', 'rostov': '罗斯托夫', 'rubinkazan': '喀山红宝石',
    'rubin': '喀山红宝石', 'akhmat': '阿赫马特', 'sochi': '索契', 'baltica': '波罗的海', 'kryliasovetov': '苏维埃之翼',
    'fakel': '法克尔', 'parinn': '下诺夫哥罗德', 'akron': '阿克伦', 'ural': '乌拉尔', 'dynamomakhachkala': '马哈奇卡拉迪纳摩',

    // 希超
    'olympiacos': '奥林匹亚科斯', 'panathinaikos': '帕纳辛奈科斯', 'aekathens': 'AEK雅典', 'aek': 'AEK雅典', 'paok': '塞萨洛尼基',
    'paoksalonika': '塞萨洛尼基', 'volos': '沃洛斯', 'volosnfc': '沃洛斯', 'aris': '阿里斯', 'oficrete': 'OFI克里特',
    'atromitos': '阿特罗米托斯', 'panserraikos': '潘塞莱科斯', 'kifisia': '基菲西亚', 'asterastripolis': '阿斯特拉斯',
    'levadiakos': '莱瓦贾科斯', 'kallithea': '卡利地亚', 'larissa': '拉里萨', 'pasgiannina': '约阿尼纳',

    // 巴甲
    'flamengo': '弗拉门戈', 'palmeiras': '帕尔梅拉斯', 'botafogo': '博塔弗戈', 'corinthians': '科林蒂安', 'saopaulo': '圣保罗',
    'saopaulofc': '圣保罗', 'cruzeiro': '克鲁塞罗', 'fluminense': '弗鲁米嫩塞', 'internacional': '巴西国际',
    'atleticomineiro': '米内罗竞技', 'fortaleza': '福塔莱萨', 'vascodagama': '瓦斯科达伽马', 'vasco': '瓦斯科达伽马',
    'santos': '桑托斯', 'bahia': '巴伊亚', 'athleticoparanaense': '巴拉那竞技', 'redbragantino': '布拉甘蒂诺红牛',
    'bragantino': '布拉甘蒂诺红牛', 'gremio': '格雷米奥', 'vitoria': '维多利亚', 'juventude': '尤文图德', 'criciuma': '克里丘马',
    'cuiaba': '库亚巴', 'atleticogoianiense': '戈亚尼亚竞技', 'chapecoense': '沙佩科恩斯', 'sportrecife': '累西腓航海',

    // 阿甲
    'riverplate': '河床', 'bocajuniors': '博卡青年', 'racingclub': '竞技俱乐部', 'racing': '竞技俱乐部',
    'independiente': '独立竞技', 'sanlorenzo': '圣洛伦索', 'velezsarsfield': '萨斯菲尔德', 'velez': '萨斯菲尔德',
    'estudiantes': '拉普拉塔大学生', 'talleres': '塔勒瑞斯', 'rosariocentral': '罗萨里奥中央', 'newells': '纽维尔老男孩',
    'newellsoldboys': '纽维尔老男孩', 'lanus': '拉努斯', 'defensayjusticia': '国防与司法', 'huracan': '飓风队',
    'argentinosjuniors': '阿根廷青年人', 'gimnasia': '拉普拉塔体操', 'unionsantafe': '圣菲联合',
    'banfield': '班菲尔德', 'godoycruz': '戈多伊克鲁斯', 'centralcordoba': '圣菲中央科尔多瓦', 'tigre': '老虎竞技',
    'platense': '普拉滕斯', 'barracascentral': '巴拉卡斯中央', 'instituto': '科尔多瓦学院', 'belgrano': '贝尔格拉诺',
    'sarmiento': '萨尔米恩托', 'atleticotucuman': '图库曼竞技', 'aldosivi': '阿尔多西维', 'riestra': '列斯特拉',

    // 美职联
    'intermiami': '迈阿密国际', 'lagalaxy': '洛杉矶银河', 'lafc': '洛杉矶FC', 'lafc': '洛杉矶FC', 'seattlesounders': '西雅图海湾人',
    'sounders': '西雅图海湾人', 'columbuscrew': '哥伦布机员', 'atlantaunited': '亚特兰大联', 'portlandtimbers': '波特兰伐木者',
    'timbers': '波特兰伐木者', 'nycfc': '纽约城', 'newyorkcity': '纽约城', 'newyorkcityfc': '纽约城', 'newyorkredbulls': '纽约红牛',
    'philadelphiaunion': '费城联', 'fccincinnati': '辛辛那提FC', 'cincinnati': '辛辛那提FC', 'austinfc': '奥斯汀FC',
    'nashvillesc': '纳什维尔SC', 'charlottefc': '夏洛特FC', 'torontofc': '多伦多FC', 'toronto': '多伦多FC',
    'vancouverwhitecaps': '温哥华白帽', 'whitecaps': '温哥华白帽', 'minnesotaunited': '明尼苏达联',
    'realsaltlake': '皇家盐湖城', 'fcdallas': '达拉斯FC', 'dallas': '达拉斯FC', 'houstondynamo': '休斯顿迪纳摩',
    'sportingkc': '堪萨斯城竞技', 'sportingkansascity': '堪萨斯城竞技', 'coloradorapids': '科罗拉多急流',
    'sanjoseearthquakes': '圣何塞地震', 'earthquakes': '圣何塞地震', 'chicagofire': '芝加哥火焰', 'dcunited': '华盛顿联',
    'orlandocity': '奥兰多城', 'orlando': '奥兰多城', 'cfmontreal': '蒙特利尔', 'montreal': '蒙特利尔',
    'newenglandrevolution': '新英格兰革命', 'stlouiscity': '圣路易斯城', 'stlouiscitysc': '圣路易斯城', 'sandiegofc': '圣迭戈FC',

    // 墨超
    'clubamerica': '墨西哥美洲', 'america': '墨西哥美洲', 'cruzazul': '蓝十字', 'monterrey': '蒙特雷', 'tigresuanl': '老虎大学',
    'tigres': '老虎大学', 'guadalajara': '瓜达拉哈拉', 'chivas': '瓜达拉哈拉', 'pumas': '墨西哥美洲狮', 'pumasunam': '墨西哥美洲狮',
    'toluca': '托卢卡', 'leon': '莱昂', 'puebla': '普埃布拉', 'pachuca': '帕丘卡', 'tijuana': '蒂华纳', 'atlas': '阿特拉斯',
    'mazatlan': '马萨特兰', 'queretaro': '克雷塔罗', 'necaxa': '内卡萨', 'santoslaguna': '桑托斯拉古纳',
    'juarez': '华雷斯', 'atleticosanluis': '圣路易斯竞技',

    // 中超
    'shanghaiport': '上海海港', 'shanghaishenhua': '上海申花', 'beijingguoan': '北京国安', 'chengdurongcheng': '成都蓉城',
    'shandongtaishan': '山东泰山', 'tianjinjinmentiger': '天津津门虎', 'zhejiangprofessional': '浙江队', 'zhejiang': '浙江队',
    'changchunyatai': '长春亚泰', 'henan': '河南队', 'henanprovincial': '河南队', 'wuhanthreetowns': '武汉三镇',
    'qingdaowestcoast': '青岛西海岸', 'qingdaohainiu': '青岛海牛', 'meizhouhakka': '梅州客家', 'shenzhenpengcity': '深圳新鹏城',
    'cangzhoumightylions': '沧州雄狮', 'cangzhou': '沧州雄狮', 'nantongzhiyun': '南通支云', 'dalianyingbo': '大连英博',
    'yunnanyukun': '云南玉昆', 'guangxipingguo': '广西平果哈嘹',

    // 日职联
    'visselkobe': '神户胜利船', 'kashimaantlers': '鹿岛鹿角', 'urawareddiamonds': '浦和红钻', 'urawa': '浦和红钻',
    'yokohamafmarinos': '横滨水手', 'yokohamamarinos': '横滨水手', 'kawasakifrontale': '川崎前锋', 'cerezoosaka': '大阪樱花',
    'gambaosaka': '大阪钢巴', 'sanfrecehiroshima': '广岛三箭', 'fctokyo': '东京FC', 'tokyo': '东京FC', 'nagoyagrampus': '名古屋鲸八',
    'nagoya': '名古屋鲸八', 'avispafukuoka': '福冈黄蜂', 'kashiwareysol': '柏太阳神', 'machidazelvia': '町田泽维亚',
    'shimizuspulse': '清水心跳', 'tokyoverdy': '东京绿茵', 'albireoniigata': '新潟天鹅', 'yokohamafc': '横滨FC',
    'kyotosanga': '京都不死鸟', 'shonanbellmare': '湘南比马', 'consadolesapporo': '札幌冈萨多', 'oitatrinita': '大分三神',
    'ventforetkofu': '甲府风林', 'roassokumamoto': '熊本深红', 'jefunitedchiba': '千叶市原', 'sagantosu': '鸟栖砂岩',

    // K 联赛
    'ulsanhd': '蔚山HD', 'ulsan': '蔚山HD', 'ulsanfc': '蔚山HD', 'gangwon': '江原FC', 'gangwonfc': '江原FC',
    'jeonbukmotors': '全北现代', 'jeonbuk': '全北现代', 'fcseoul': '首尔FC', 'seoul': '首尔FC',
    'daejeoncitizen': '大田韩亚市民', 'daejeon': '大田韩亚市民', 'gimcheonsangmu': '金泉尚武', 'gimcheon': '金泉尚武',
    'daegufc': '大邱FC', 'daegu': '大邱FC', 'pohangsteelers': '浦项制铁', 'pohang': '浦项制铁', 'incheonunited': '仁川联',
    'incheon': '仁川联', 'jeju': '济州SK', 'jejuunited': '济州SK', 'gwangjufc': '光州FC', 'gwangju': '光州FC', 'seouleland': '首尔E兰', 'seoulelandfc': '首尔E兰', 'busanipark': '釜山偶像', 'ansanggreeners': '安山格林纳斯', 'cheonancity': '天安城', 'incheonunited': '仁川联',
    'suwonfc': '水原FC', 'suwonsamsung': '水原三星蓝翼', 'suwonsamsungbluewings': '水原三星蓝翼', 'seongnam': '城南FC', 'seongnamfc': '城南FC',

    // 沙特联
    'alhilal': '利雅得新月', 'alnassr': '利雅得胜利', 'alittihad': '吉达联合', 'alahli': '吉达国民', 'alshabab': '利雅得青年',
    'alettifaq': '达曼协作', 'altaawon': '布赖代合作', 'altaawoun': '布赖代合作', 'alfateh': '法特赫', 'alraed': '布赖代先锋',
    'alkholood': '胡拜尔', 'alfayha': '费哈', 'alokhdood': '欧库杜', 'alwehda': '麦加统一', 'alriyadh': '利雅得体育',
    'alkhaleej': '海湾FC', 'alqadsiah': '库迪西亚', 'damac': '达马克', 'alhazem': '哈森姆', 'altai': '塔伊', 'alfaisaly': '费萨利',
    'aladalah': '阿德拉', 'albatin': '巴廷', 'alnahda': '哈迪', 'alorobah': '欧鲁巴赫',

    // 澳超
    'aucklandfc': '奥克兰FC', 'melbournecity': '墨尔本城', 'melbournevictory': '墨尔本胜利', 'sydneyfc': '悉尼FC',
    'westernsydneywanderers': '西悉尼流浪者', 'wanderers': '西悉尼流浪者', 'adelaideunited': '阿德莱德联',
    'newcastlejets': '纽卡斯尔喷气机', 'brisbaneroar': '布里斯班狮吼', 'centralcoastmariners': '中央海岸水手',
    'mariners': '中央海岸水手', 'perthglory': '珀斯光荣', 'westernunited': '西部联', 'macarthurfc': '麦克阿瑟FC',
    'wellingtonphoenix': '惠灵顿凤凰',

    // 欧战常见球队
    'shakhtardonetsk': '顿涅茨克矿工', 'qarabag': '卡拉巴赫', 'slovanbratislava': '布拉迪斯拉发',
    'redstarbelgrade': '贝尔格莱德红星', 'crvenazvezda': '贝尔格莱德红星', 'kairat': '阿拉木图凯拉特', 'kairatalmaty': '阿拉木图凯拉特',
    'thenewsaints': '新圣徒', 'lincolnredimps': '林肯红魔', 'vikingurreykjavik': '雷克雅未克维京人', 'malmoff': '马尔默',
    'dinamozagreb': '萨格勒布迪纳摩', 'gnkdinamozagreb': '萨格勒布迪纳摩', 'pafos': '帕福斯', 'pafosfc': '帕福斯',
    'maccabitelaviv': '特拉维夫马卡比', 'olympiquemarseille': '马赛', 'olympiakos': '奥林匹亚科斯'
  };

  // 简称：中文名过长、空间不足时使用（键为规范化英文名）
  const S = {
    'realmadrid': '皇马', 'barcelona': '巴萨', 'atleticomadrid': '马竞', 'athleticclub': '毕尔巴鄂', 'athleticbilbao': '毕尔巴鄂',
    'parissaintgermain': '巴黎', 'psg': '巴黎', 'inter': '国米', 'intermilan': '国米', 'milan': '米兰', 'acmilan': '米兰',
    'newcastle': '纽卡', 'newcastleunited': '纽卡', 'astonvilla': '维拉', 'sheffieldwednesday': '谢周三', 'sheffieldunited': '谢菲联',
    'sheffieldutd': '谢菲联', 'westbrom': '西布朗', 'westbromwichalbion': '西布朗', 'qpr': 'QPR', 'middlesbrough': '米堡',
    'nottinghamforest': '森林', 'trabzonspor': '特拉布宗', 'youngboys': '年轻人', 'bscyoungboys': '年轻人',
    'redstarbelgrade': '贝尔格莱德', 'crvenazvezda': '贝尔格莱德', 'slovanbratislava': '布拉迪',
    'cska': '中央陆军', 'cskamoscow': '中央陆军', 'spartakmoscow': '斯巴达克', 'spartak': '斯巴达克',
    'lokomotivmoscow': '火车头', 'lokomotiv': '火车头', 'dynamomoscow': '迪纳摩', 'dynamomakhachkala': '马哈奇卡拉',
    'krasnodar': '克拉斯诺', 'olympiacos': '奥林匹亚', 'panathinaikos': '帕纳辛奈',
    'redbragantino': '布拉甘蒂诺', 'bragantino': '布拉甘蒂诺', 'atleticogoianiense': '戈亚尼亚',
    'estudiantes': '大学生', 'gimnasia': '体操', 'centralcordoba': '中央科尔多瓦', 'newells': '纽维尔', 'newellsoldboys': '纽维尔',
    'seattlesounders': '西雅图', 'sounders': '西雅图', 'columbuscrew': '哥伦布', 'crew': '哥伦布',
    'atlantaunited': '亚特兰大', 'portlandtimbers': '波特兰', 'timbers': '波特兰', 'nashvillesc': '纳什维尔', 'nashville': '纳什维尔',
    'sportingkc': '堪萨斯城', 'sportingkansascity': '堪萨斯城', 'coloradorapids': '科罗拉多', 'rapids': '科罗拉多',
    'newenglandrevolution': '新英格兰', 'revolution': '新英格兰', 'vancouverwhitecaps': '温哥华', 'whitecaps': '温哥华',
    'westernsydneywanderers': '西悉尼', 'wanderers': '西悉尼', 'centralcoastmariners': '中央海岸', 'mariners': '中央海岸',
    'newcastlejets': '纽卡斯尔', 'santoslaguna': '桑托斯', 'santos': '桑托斯',
    'machidazelvia': '町田', 'consadolesapporo': '札幌', 'daejeoncitizen': '大田市民', 'daejeon': '大田市民',
    'suwonsamsungbluewings': '水原三星', 'suwonsamsung': '水原三星', 'olympiquelyon': '里昂', 'olympiquemarseille': '马赛'
  };

  // 5 个字及以上的中文名统一补充简称
  Object.assign(S, {
    'bristolcity': '布里斯托', 'huddersfield': '哈德斯', 'realbetis': '贝蒂斯', 'villarreal': '比利亚雷尔',
    'laspalmas': '拉斯帕尔马', 'valladolid': '巴拉多利德', 'realvalladolid': '巴拉多利德',
    'racingsantander': '桑坦德', 'deportivo': '拉科', 'deportivolacoruna': '拉科',
    'salernitana': '萨勒尼塔', 'frosinone': '弗罗西诺',
    'bayernmunich': '拜仁', 'bayernmunchen': '拜仁', 'bayern': '拜仁', 'rbleipzig': '莱比锡', 'leipzig': '莱比锡',
    'wolfsburg': '狼堡', 'werderbremen': '不莱梅', 'bremen': '不莱梅', 'darmstadt': '达姆',
    'holsteinkiel': '基尔', 'kiel': '基尔', 'hertha': '赫塔', 'herthabsc': '赫塔',
    'hannover': '汉诺威', 'hannover96': '汉诺威', 'kaiserslautern': '凯泽',
    'fortunadusseldorf': '杜塞尔', 'dusseldorf': '杜塞尔', 'ingolstadt': '因戈尔',
    '1860munich': '1860', 'munich1860': '1860', 'dresden': '德累斯顿', 'dynamodresden': '德累斯顿',
    'estoril': '埃斯托里', 'boavista': '博阿维', 'portimonense': '波尔蒂芒', 'penafiel': '佩纳菲', 'oliveirense': '奥利维',
    'az': '阿尔克马', 'azalkmaar': '阿尔克马', 'fortunasittard': '福图纳', 'excelsior': '精英', 'excelsiorrotterdam': '精英',
    'spartarotterdam': '斯巴达', 'heracles': '赫拉克', 'heraclesalmelo': '赫拉克',
    'almerecity': '阿尔梅勒', 'almerecityfc': '阿尔梅勒', 'dordrecht': '多德雷', 'mvv': '马斯特里',
    'anderlecht': '安德莱', 'rscanderlecht': '安德莱', 'cerclebrugge': '色格拉', 'cercle': '色格拉', 'zulte': '聚尔特', 'zultewaregem': '聚尔特',
    'galatasaray': '加拉塔', 'basaksehir': '巴萨克', 'istanbulbasaksehir': '巴萨克',
    'alanyaspor': '阿拉尼亚', 'antalyaspor': '安塔利亚', 'samsunspor': '萨姆松', 'gaziantep': '加济安', 'gazisehirgaziantep': '加济安',
    'konyaspor': '科尼亚', 'bodrumspor': '博德鲁姆', 'kayserispor': '开塞利', 'hatayspor': '哈塔伊',
    'pendikspor': '彭迪克', 'karagumruk': '卡拉古', 'fatihkaragumruk': '卡拉古', 'istanbulspor': '伊斯坦布尔', 'bandirmaspor': '班德尔马',
    'grasshoppers': '草蜢', 'grasshopper': '草蜢', 'redbullsalzburg': '萨尔茨堡', 'rbsalzburg': '萨尔茨堡', 'salzburg': '萨尔茨堡',
    'rapidvienna': '快速', 'rapidwien': '快速', 'rapid': '快速', 'austriavienna': '奥地利', 'austriawien': '奥地利',
    'wolfsberger': '沃尔夫斯', 'wolfsbergerac': '沃尔夫斯', 'lustenau': '卢斯滕瑙', 'austrialustenau': '卢斯滕瑙',
    'rangers': '流浪者', 'glasgowrangers': '流浪者', 'kilmarnock': '基尔马', 'stjohnstone': '圣约翰',
    'fredericia': '弗雷德里', 'lillestrom': '利勒斯特', 'sarpsborg': '萨尔普斯', 'sarpsborg08': '萨尔普斯',
    'stromsgodset': '斯特罗姆', 'sandefjord': '桑德菲', 'fredrikstad': '弗雷德里', 'kfumoslo': '奥斯陆', 'kristiansund': '克里斯蒂',
    'aik': 'AIK', 'elfsborg': '埃尔夫斯', 'ifelfsborg': '埃尔夫斯', 'halmstad': '哈尔姆', 'halmstadsbk': '哈尔姆', 'brommapojkarna': '布洛马',
    'kryliasovetov': '苏维埃', 'parinn': '下诺夫',
    'aekathens': 'AEK', 'aek': 'AEK', 'paok': '塞萨洛', 'paoksalonika': '塞萨洛', 'oficrete': 'OFI',
    'atromitos': '阿特罗米', 'panserraikos': '潘塞莱', 'levadiakos': '莱瓦贾',
    'palmeiras': '帕尔梅拉', 'fluminense': '弗鲁米嫩', 'vascodagama': '瓦斯科', 'vasco': '瓦斯科', 'chapecoense': '沙佩科恩', 'sportrecife': '累西腓',
    'racingclub': '竞技', 'velezsarsfield': '萨斯菲', 'velez': '萨斯菲', 'rosariocentral': '罗萨里奥',
    'defensayjusticia': '国防司法', 'argentinosjuniors': '阿根廷青年', 'godoycruz': '戈多伊',
    'barracascentral': '巴拉卡斯', 'instituto': '科尔多瓦', 'belgrano': '贝尔格拉', 'sarmiento': '萨尔米恩', 'atleticotucuman': '图库曼',
    'intermiami': '迈阿密', 'fccincinnati': '辛辛那提', 'cincinnati': '辛辛那提', 'austinfc': '奥斯汀', 'charlottefc': '夏洛特',
    'torontofc': '多伦多', 'toronto': '多伦多', 'minnesotaunited': '明尼苏达', 'minnesota': '明尼苏达',
    'fcdallas': '达拉斯', 'dallas': '达拉斯', 'houstondynamo': '休斯顿', 'dynamo': '休斯顿',
    'sanjoseearthquakes': '圣何塞', 'earthquakes': '圣何塞', 'sandiegofc': '圣迭戈',
    'clubamerica': '美洲', 'america': '美洲', 'guadalajara': '瓜达拉', 'chivas': '瓜达拉', 'pumas': '美洲狮', 'pumasunam': '美洲狮',
    'atleticosanluis': '圣路易斯',
    'tianjinjinmentiger': '津门虎', 'qingdaowestcoast': '西海岸', 'shenzhenpengcity': '新鹏城', 'guangxipingguo': '广西平果',
    'visselkobe': '神户', 'nagoyagrampus': '名古屋', 'nagoya': '名古屋', 'kyotosanga': '京都',
    'alhilal': '希拉尔', 'alnassr': '纳斯尔', 'shakhtardonetsk': '矿工', 'vikingurreykjavik': '雷克雅未克',
    'maccabitelaviv': '马卡比', 'dinamozagreb': '迪纳摩', 'gnkdinamozagreb': '迪纳摩',
    'brentford': '布伦特', 'ipswich': '伊普斯', 'wrexham': '雷克斯', 'almeria': '阿尔梅里', 'albacete': '阿尔瓦塞',
    'castellon': '卡斯特利', 'schalke': '沙尔克', 'schalke04': '沙尔克', 'karlsruher': '卡尔斯鲁', 'karlsruhersc': '卡尔斯鲁',
    'elversberg': '埃弗斯贝', 'bielefeld': '比勒费', 'arminiabielefeld': '比勒费', 'muenster': '明斯特', 'preussenmunster': '明斯特',
    'strasbourg': '斯特拉斯', 'grenoble': '格勒诺布', 'sportingcp': '葡体', 'sporting': '葡体', 'sportinglisbon': '葡体',
    'gilvicente': '吉尔维', 'besiktas': '贝西克塔', 'sivasspor': '锡瓦斯', 'sturmgraz': '格拉茨', 'grazerak': '格拉茨',
    'brann': '卑尔根', 'odd': '奥德', 'rubinkazan': '喀山', 'rubin': '喀山', 'asterastripolis': '阿斯特拉',
    'atleticomineiro': '米内罗', 'athleticoparanaense': '巴拉那', 'aldosivi': '阿尔多西', 'lagalaxy': '银河', 'lafc': '洛杉矶FC',
    'chicagofire': '芝加哥', 'fire': '芝加哥', 'stlouiscity': '圣路易斯', 'stlouiscitysc': '圣路易斯', 'ansanggreeners': '安山',
    'alshabab': '沙巴布', 'altaawon': '合作', 'altaawoun': '合作', 'alraed': '先锋', 'alriyadh': '利雅得',
    'aucklandfc': '奥克兰', 'melbournevictory': '墨尔本', 'adelaideunited': '阿德莱德', 'brisbaneroar': '布里斯班',
    'macarthurfc': '麦克阿瑟', 'wellingtonphoenix': '惠灵顿', 'kairat': '凯拉特', 'kairatalmaty': '凯拉特', 'realsaltlake': '盐湖城'
  });

  function teamZh(name) {
    const k = normName(name);
    if (!k) return null;
    if (D[k]) return D[k];
    return null;
  }
  function teamShort(name) {
    const k = normName(name);
    return (k && S[k]) || null;
  }

  return { normName, teamZh, teamShort, DICT: D, SHORT: S };
});
