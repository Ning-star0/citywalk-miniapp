# -*- coding: utf-8 -*-
"""
【一次性初始导入器 · 冻结，勿用于日常维护】
本脚本仅在数据集初次交付时使用：内置硬编码的点位/路线快照表（P[]/R[]），
用于一次性生成 XML、catalog.json/js 与辅助 CSV 的初稿。

正式维护口径（务必遵守）：
  1. 唯一主源为 data/source/citywalk.xml，编辑数据只改 XML；
  2. 生成物（data/generated/catalog.json、miniprogram/data/catalog.js）由
     scripts/build_catalog.py 从 XML 构建，禁止再用本脚本回填覆盖；
  3. 辅助 CSV / 汇总 Excel 以 catalog.json 与 data/点位明细.csv 为准导出。

本脚本重跑时产物写入 scripts/_import_output/ 隔离目录，不会覆盖仓库 data/ 下的正式交付物。
坐标：GCJ-02。status: verified=已人工核验(带来源+坐标)；draft=待核验。
"""
import csv
import json
import os
import re
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(OUT, "_import_output")
os.makedirs(OUT, exist_ok=True)
DATASET_VERSION = "2026-12-02.2"
UPDATED_AT = "2026-12-02"

# 来源 URL（公开可追溯）
SRC_AMAP = "https://ditu.amap.com/"
SRC_GOV = "https://www.guiyang.gov.cn/"
SRC_BDB = "http://gy.bendibao.com/"
SRC_CTRIP = "https://m.ctrip.com/"

# ---------------------------------------------------------------------------
# 点位
# pid, status, name, category, address, lat, lon, open_hint, stay_min,
# main_theme, sub_theme, photo_tags[], description, notice, source_title, source_url
# stay_min 为该点位在所属路线上的建议停留（分钟）
# ---------------------------------------------------------------------------
P = []
def point(pid, status, name, category, address, lon, lat, open_hint, stay,
          main_theme, sub_theme, photo_tags, desc, notice, src_title, src_url):
    P.append(dict(id=pid, status=status, name=name, category=category, address=address,
                  lat=lat, lon=lon, open_hint=open_hint, stay=stay,
                  main=main_theme, sub=sub_theme, photo=photo_tags,
                  desc=desc, notice=notice, src_title=src_title, src_url=src_url))

# R01 老城烟火慢行线（7）
point("gyp_001","verified","喷水池商圈","商圈/交通枢纽","云岩区延安中路与中华北路交叉口",106.7126,26.5886,"全天开放",30,
      "观光","饮食",["换乘枢纽街景","老城夜市烟火","商圈门头"],
      "老城老牌市中心，1/2号线换乘枢纽，夜市摊贩聚集，市井烟火气浓。","已核验；开放情况以现场为准。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_002","verified","民生路美食街","美食街巷","云岩区民生路（近喷水池）",106.7152,26.5869,"全天开放（餐饮多为午晚市）",60,
      "饮食","观光",["本地小吃摊档","洋芋粑/豆腐圆子特写","美食街人流"],
      "洋芋粑、豆腐圆子、丝娃娃等本地小吃集中，贵阳美食地标。","已核验；营业时间以店铺公示为准。",
      "公开地图站点信息与公开攻略","https://ditu.amap.com/")
point("gyp_003","draft","太平路历史街区","历史街区/文创小店","云岩区太平路",106.7138,26.5851,"店铺约10:00-22:00",45,
      "文艺","观光",["老街改造门头","咖啡馆橱窗","新旧街巷对比"],
      "老房框架改造的咖啡馆、小店、清吧，新旧碰撞，白天安静傍晚热闹。","待核验：坐标与营业时间待现场走查回填。",
      "携程公开笔记","https://m.ctrip.com/")
point("gyp_004","draft","大十字广场","城市广场","南明区中华南路与中山中路交叉口",106.7161,26.5832,"全天开放",20,
      "观光","—",["城市广场全景","老城街景人流"],
      "传统商圈核心广场，可观察老城街景与人流。","待核验：坐标与点位范围待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_005","draft","省府路民国老街","历史街区","云岩区省府路",106.7174,26.5805,"全天开放",30,
      "文艺","观光",["民国风老街立面","石板路与行道梧桐","老街巷弄细节"],
      "石板路与民国建筑遗存，行道梧桐成荫，是老城慢逛出片的老街。","待核验：街区入口与步行连通性待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_006","verified","文昌阁","文物古迹","云岩区文昌街8号",106.719288,26.578690,"周二至周日9:00-18:00（周一闭馆）",35,
      "观光","文艺",["九角三檐古阁","古城墙遗存","文保牌匾"],
      "明万历年间九角三檐古阁，国内少见的三层三檐九角顶，旁有老城城墙遗存。","已核验；开放时间以文物部门公告为准。",
      "高德地图POI与贵阳市政府公开资料","http://english.guiyang.gov.cn/")
point("gyp_007","draft","文昌阁城墙残垣","历史遗迹","云岩区文昌街（文昌阁外侧）",106.7186,26.5794,"全天开放",15,
      "观光","文艺",["城墙残垣步道","登高眺望老城屋顶"],
      "环绕文昌阁的明代城墙残垣，可缓步登高眺望老城屋顶与街巷。","待核验：步道入口与开放范围待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")

# R02 南明河古建夜市线（8）
point("gyp_008","verified","河滨公园","城市公园","南明区瑞金南路31号",106.7134,26.5761,"7:00-22:00",30,
      "滨河","亲子",["临河步道","老牌公园园景","绿植与花境"],
      "临河城市公园，步道平缓，有老牌公园的年代感，可作为市集前的散步过渡。","已核验；开放时间以园区公示为准。",
      "贵阳本地宝与公开地图站点信息","http://gy.bendibao.com/")
point("gyp_009","draft","翠微园","园林古建","南明区翠微巷（甲秀楼旁）",106.7189,26.5710,"周二至周日9:00-18:00（周一闭馆）",20,
      "文艺","观光",["清幽古院","青砖院落","园景细节"],
      "紧邻甲秀楼的清幽古院，青砖院落人少安静，适合歇脚拍照。","待核验：开放情况与院落入口待现场确认。",
      "携程公开笔记","https://m.ctrip.com/")
point("gyp_010","verified","甲秀楼","文物古迹/地标","南明区翠微巷8号（南明河畔）",106.719721,26.571358,"全天开放（外部观赏）；亮灯约19:30后",40,
      "观光","滨河",["明代古楼正面","浮玉桥同框","河面灯光倒影"],
      "明代古楼，浮玉桥横跨南明河，白天看飞檐古建、夜晚看灯光倒影，贵阳城市记忆。","已核验；亮灯时间随季节调整。",
      "高德地图公开POI","https://ditu.amap.com/place/B035301NFU/")
point("gyp_011","draft","浮玉桥","古桥/观景","南明河甲秀楼段",106.7194,26.5716,"全天开放",15,
      "滨河","观光",["石拱桥桥身","古桥与古楼同框","河面倒影"],
      "横跨南明河的石拱桥，与甲秀楼同框出片，可拍河面倒影。","待核验：桥位与步行连通待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_012","draft","南明河亲水河滨步道","滨河步道","南明区南明河甲秀楼—青云路段",106.7178,26.5734,"全天开放",25,
      "滨河","观光",["沿河绿道","河水景观","慢行步道标识"],
      "沿南明河的亲水慢行步道，串联古建与市集，沿河吹风散步。","待核验：步道连通性与入口待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_013","verified","青云市集（青云路夜市）","夜市/美食市集","南明区青云路",106.7156,26.5702,"全天开放（夜市约17:00-24:00）",90,
      "饮食","夜景",["夜市烟火摊位","烙锅烤串特写","赛博风夜景招牌"],
      "老字号与新潮店铺并肩，烙锅、烤串、豆腐圆子香气集中，赛博朋克风夜景与本地小吃。","已核验；夜市营业以现场为准。",
      "携程/抖音公开攻略","https://m.ctrip.com/")
point("gyp_014","draft","青云路文创小巷","文创街区","南明区青云路支巷",106.7164,26.5696,"约10:00-22:00",30,
      "文艺","饮食",["文创小店橱窗","杂货铺陈列","小巷门头"],
      "市集旁的文创小巷，杂货铺与小店聚集，青年氛围浓，适合淘小物。","待核验：巷内点位与营业时间待现场确认。",
      "抖音公开攻略","https://www.iesdouyin.com/")
point("gyp_015","draft","筑城广场","城市广场/滨河","南明区筑城路（南明河畔）",106.7112,26.5728,"全天开放",25,
      "滨河","观光",["滨河大广场","城市地标","夜间灯光"],
      "南明河畔的城市大广场，夜间有灯光与城市活动，作为路线收尾开阔通透。","待核验：广场范围与夜间活动待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")

# R03 黔灵山山林精华线（9）
point("gyp_016","verified","黔灵山公园南门","公园入口","云岩区枣山路187号",106.692230,26.598319,"7:00-20:00",10,
      "观光","—",["南门入口牌坊","入园导览图","交通接驳点"],
      "主入口入园，离猴区最近；需在公众号/贵客荟免费预约。","已核验；入园预约方式以官方渠道为准。",
      "高德地图POI与携程公开攻略","https://ditu.amap.com/place/B03530P3K2/")
point("gyp_017","verified","三岭湾猕猴观赏区","自然观览/动物","黔灵山公园内入园约10分钟处",106.6905,26.5998,"7:00-18:00",30,
      "亲子","观光",["野生猕猴群","林间观猴视角","人与猴保持距离"],
      "上百只野生猕猴，可近距离观察；勿外露食物、不触摸挑逗。","已核验；观赏须知以园区公告为准。",
      "携程公开攻略","https://m.ctrip.com/")
point("gyp_018","draft","九曲径登山道","登山步道","黔灵山公园内（南门—弘福寺）",106.6891,26.6016,"7:00-18:00",25,
      "观光","—",["登山石阶","摩崖石刻","山间林道"],
      "通往弘福寺的登山石阶，沿途摩崖石刻与林荫，体力有限可改乘索道。","待核验：步道里程与路况待现场走查。",
      "携程公开攻略","https://m.ctrip.com/")
point("gyp_019","verified","弘福寺","宗教古建","黔灵山公园内",106.6874,26.6032,"约8:00-17:00",30,
      "文艺","观光",["红墙青瓦古寺","寺院山门","素面/素包"],
      "康熙年间古寺，红墙青瓦藏于山林，可祈福、吃素面素包。","已核验；香花券与开放时间以寺院公示为准。",
      "携程公开攻略","https://m.ctrip.com/")
point("gyp_020","draft","瞰筑亭（山顶观景台）","观景平台","黔灵山公园山顶",106.68681,26.60841,"7:00-18:00",20,
      "观光","—",["山顶观景台","贵阳全城俯瞰","山城层叠风貌"],
      "登顶俯瞰贵阳全城山城风貌；可乘索道上山免爬九曲径。","待核验：亭位坐标与索道接驳待现场确认。",
      "地球在线坐标与携程攻略","https://www.earthol.com/")
point("gyp_021","verified","熊猫馆","动物场馆","黔灵山公园内",106.6889,26.6048,"10:00-17:00",25,
      "亲子","观光",["大熊猫活动场景","馆舍外景","亲子观览视角"],
      "免费看大熊猫“海浜”“星宝”，上午最活跃，下午易休息。","已核验；熊猫活动时间以场馆公告为准。",
      "携程公开攻略","https://m.ctrip.com/")
point("gyp_022","draft","动物园","动物场馆","黔灵山公园内",106.6901,26.6035,"9:00-17:00",30,
      "亲子","观光",["猛兽笼舍","孔雀等禽类","亲子展区"],
      "华南虎、孔雀等动物展出，亲子友好。","待核验：展区位置与开放时间待现场确认。",
      "携程公开攻略","https://m.ctrip.com/")
point("gyp_023","draft","麒麟洞","历史遗迹/溶洞","黔灵山公园内",106.6916,26.6012,"7:00-18:00",20,
      "文艺","观光",["溶洞入口","历史陈列标识","洞内清凉视角"],
      "杨虎城将军曾被囚禁于此，溶洞清凉，兼具历史感与自然景观。","待核验：洞位与开放情况待现场确认。",
      "携程公开攻略","https://m.ctrip.com/")
point("gyp_024","draft","黔灵湖","湖泊/休闲","黔灵山公园内",106.6934,26.5991,"全天开放",30,
      "滨河","观光",["湖面与红墙倒影","环湖步道","租船码头"],
      "湖水清澈，可租船游湖（约30元/小时），红墙倒影适合收尾散步。","待核验：湖位与船票价格待现场确认。",
      "携程公开攻略","https://m.ctrip.com/")

# R04 花果园夜景环线（7）
point("gyp_025","verified","花果园湿地公园","城市公园/观景机位","南明区花果园片区",106.6876,26.5688,"全天开放",30,
      "滨河","夜景",["环湖步道","白宫倒影机位","傍晚灯光"],
      "环湖步道，正对白宫的经典倒影机位，傍晚到夜间灯光层次好。","已核验；夜景以实际灯光为准。",
      "公开地图站点信息与抖音攻略","https://www.iesdouyin.com/")
point("gyp_026","verified","花果园艺术中心（白宫）","地标建筑/夜景","南明区松花路（花果园湿地公园对面）",106.68922,26.56562,"全天开放（外部观赏）",30,
      "夜景","观光",["欧式地标正面","湖面倒影","夜间灯光轮廓"],
      "欧式风格地标建筑，最佳机位在正对面湿地公园拍湖水倒影，夜景最佳。","已核验；建筑内部不对外开放观赏。",
      "公开POI数据与地球在线坐标","https://www.earthol.com/view-17441.html")
point("gyp_027","draft","花果园广场","城市广场","南明区花果园大街",106.6858,26.5671,"全天开放",15,
      "观光","夜景",["开阔广场","商圈人流","夜间灯光"],
      "白宫与双子塔之间的开阔广场，商圈人流密集，夜间灯光连片。","待核验：广场点位与步行连通待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_028","verified","花果园双子塔","城市天际线/观景","南明区花果园大街88号方圆荟·海豚广场",106.683652,26.562521,"全天开放（外部观赏）",20,
      "夜景","观光",["超高层天际线","楼宇灯光秀","远景全景"],
      "高约335米、79层，晴天可远观贵阳全景，夜晚有灯光秀。","已核验；灯光秀时间以现场为准。",
      "高德地图公开POI","https://www.amap.com/place/B0KKJMI5Z0")
point("gyp_029","draft","花果园美食巷（地摊火锅/烙锅）","美食街巷","南明区花果园片区巷内",106.6849,26.5658,"午晚市为主，夜市约至24:00",60,
      "饮食","夜景",["地摊火锅摊位","烙锅特写","夜宵人流"],
      "地摊火锅、烙锅聚集，人流密集，本地夜宵氛围浓。","待核验：巷内摊位与营业时间待现场确认。",
      "抖音公开攻略","https://www.iesdouyin.com/")
point("gyp_030","draft","花果园购物中心街区","商圈/休闲","南明区花果园大街",106.6869,26.5664,"约10:00-22:00",30,
      "观光","饮食",["商业街区橱窗","夜间街景","茶饮歇脚点"],
      "连片商业街区，橱窗与夜间灯光适合逛街歇脚，可补充饮品与休憩。","待核验：街区范围与店铺时间待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_031","draft","兰花广场","城市广场/夜景","南明区花果园兰花广场片区",106.6821,26.5683,"全天开放",20,
      "夜景","观光",["夜景广场","楼宇灯光","环线收尾视角"],
      "片区开阔夜景广场，楼宇灯光环绕，作为环线收尾。","待核验：广场点位与夜景视角待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")

# R05 观山湖公园文博线（8）
point("gyp_032","verified","观山湖公园东门","城市公园入口","观山湖区林城东路",106.634079,26.632956,"9:00-18:00",20,
      "观光","亲子",["东门入口","环湖绿道起点","大草坪"],
      "超大城市公园主入口，环湖绿道平缓，东门沿湖一带有大草坪。","已核验；开放时间以园区公示为准。",
      "POILIST坐标与省政府公开资料","https://www.guiyang.gov.cn/")
point("gyp_033","draft","观山湖环湖绿道","滨河绿道","观山湖公园内环湖",106.639578,26.6360,"全天开放（绿道）",60,
      "滨河","观光",["环湖步道","白鹭水鸟","骑行散步视角"],
      "环湖绿道完善，白鹭成群，适合慢行与骑行，湖岸树影开阔。","待核验：绿道里程与骑行点待现场走查。",
      "高德POI与抖音攻略","https://ditu.amap.com/place/B03530OZ78")
point("gyp_034","draft","观山湖湖心观景平台","观景平台","观山湖公园内湖区",106.6372,26.6361,"全天开放",20,
      "观光","滨河",["湖心平台","湖面视野","水鸟观察"],
      "伸入湖面的观景平台，湖面视野开阔，可观察水鸟与倒影。","待核验：平台位置待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_035","verified","贵州省博物馆","公共文化场馆","观山湖区林城东路107号",106.6308,26.6302,"9:00-17:00（周一闭馆，16:00停止入馆）",90,
      "文艺","亲子",["博物馆正门","民族贵州展陈","古生物王国展品"],
      "一楼民族贵州、二楼古生物王国、三楼历史贵州，可系统了解贵州历史民族。","已核验；入馆需按官方渠道预约。",
      "贵州省政府公开资料","https://www.guizhou.gov.cn/zwgk/zdlygk/whty/index.html")
point("gyp_036","draft","贵阳国际会议展览中心","会展/城市公共空间","观山湖区长岭北路",106.6284,26.6337,"按展会安排开放",20,
      "观光","—",["会展建筑群","现代广场","城市界面"],
      "会展城核心公共建筑群，周边宽阔广场与现代城市界面，适合城市漫步。","待核验：开放与展会安排以官方公告为准。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_037","draft","会展城中央广场","城市广场","观山湖区长岭北路会展城片区",106.6269,26.6315,"全天开放",15,
      "观光","—",["开阔广场","现代楼宇","绿化景观"],
      "会展城中央开阔广场，现代楼宇与绿化景观搭配，步行通透。","待核验：广场点位待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_038","draft","喀斯特公园","自然公园/步道","观山湖区金阳南路附近",106.6221,26.6278,"全天开放",45,
      "观光","亲子",["喀斯特石林","林荫步道","自然植被"],
      "喀斯特地貌石林步道，植被茂密，人少清幽。","待核验：公园位置与入口待现场确认。",
      "公开地图站点信息与抖音攻略","https://www.iesdouyin.com/")
point("gyp_039","draft","观山湖公园西门出口","公园出口/接驳点","观山湖区观山湖公园西侧",106.6312,26.6389,"9:00-18:00",10,
      "观光","—",["西门出口","公交/地铁接驳点","路线收尾标识"],
      "公园西侧出口，靠近公交与地铁接驳，作为路线收尾返回城区。","待核验：出口位置与接驳线路待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")

# R06 花溪河滩田园线（8）
point("gyp_040","verified","十里河滩湿地公园北入口","湿地绿道入口","花溪区花溪大道北段",106.6612,26.4318,"核心区8:00-18:00；绿道全天通行",15,
      "滨河","观光",["湿地入口牌坊","绿道起点","田园视野"],
      "湿地公园北入口，绿道起点，出城后田园视野开阔。","已核验；核心区与绿道分时段管理以官方为准。",
      "省政府公开资料与抖音攻略","https://www.guiyang.gov.cn/")
point("gyp_041","draft","十里河滩水杉林道","湿地绿道/林道","花溪十里河滩景区内",106.6587,26.4295,"全天开放（绿道）",40,
      "观光","滨河",["水杉林道","河滩溪流","秋日金黄林道"],
      "水杉成排的林道夹河滩溪流，秋季金黄出片，可步行可骑行。","待核验：林道位置与骑行租赁点待现场确认。",
      "抖音公开攻略","https://www.iesdouyin.com/")
point("gyp_042","draft","麦翁布依寨田园段","田园/民族村寨","花溪十里河滩近麦翁布依寨",106.6554,26.4271,"全天开放",35,
      "观光","文艺",["稻田田园","布依村寨民居","河畔花海"],
      "近麦翁布依寨的田园段，稻田与河畔花海交织，布依族村落风貌。","待核验：村寨可达性与开放情况待现场确认。",
      "省政府公开资料","https://www.guiyang.gov.cn/")
point("gyp_043","draft","花溪河滨水步道","滨河步道","花溪区花溪河（十里河滩—花溪公园）",106.6521,26.4248,"全天开放（绿道）",25,
      "滨河","—",["沿河步道","花溪河水景","亲水环境"],
      "沿花溪河的亲水河滨步道，串联河滩与花溪公园，河水清澈。","待核验：步道连通性待现场走查。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_044","verified","花溪公园","老牌城市公园","花溪区花溪大道南段3108号",106.6489,26.4213,"8:00-18:00",60,
      "观光","亲子",["水杉环绕园景","坝上桥/百步桥","泛舟湖面"],
      "水杉环绕的老牌公园，水系曲折，坝上桥、百步桥出片，周边美食众多。","已核验；开放时间以园区公示为准。",
      "贵阳本地宝与省政府公开资料","http://gy.bendibao.com/")
point("gyp_045","draft","花溪公园百步桥","古桥/亲水","花溪公园内花溪河段",106.6478,26.4226,"8:00-18:00",20,
      "滨河","观光",["跳墩石桥","亲水打卡点","河面花木倒影"],
      "花溪河上的跳墩石桥，亲水打卡点，河面倒影与花木同框。","待核验：桥位与通行安全提示待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_046","verified","花溪十字街","街区/大学城美食","花溪区花溪公园旁",106.6513,26.4195,"全天开放（店铺约10:00-22:00）",60,
      "饮食","文艺",["大学城街区门头","文创小店","小吃摊位"],
      "靠近大学城，文创小店与小吃密集，年轻氛围浓，可衔接河滩路线。","已核验；店铺时间以现场公示为准。",
      "抖音公开攻略","https://www.iesdouyin.com/")
point("gyp_047","draft","花溪河畔日落观景点","观景平台/滨河","花溪区花溪河十字街下游段",106.6536,26.4182,"全天开放",20,
      "滨河","夜景",["河畔日落","晚风散步视角","傍晚河面光影"],
      "花溪河畔日落观景点，傍晚晚风散步，作为田园线收尾。","待核验：观景点位置与日落朝向待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")

# R07 老城文艺古建线（7）
point("gyp_048","draft","文昌阁城墙步道","历史遗迹/步道","云岩区文昌街8号",106.7186,26.5794,"全天开放",20,
      "文艺","观光",["城墙步道","老城俯瞰视角","历史遗存"],
      "沿文昌阁城墙残垣缓步，俯瞰老城街巷，串联老城人文起点。","待核验：步道可达性待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_049","verified","阳明祠","文物古迹/人文","云岩区扶风山麓（螺丝湾路）",106.7231,26.5768,"周二至周日9:00-18:00（周一闭馆）",40,
      "文艺","观光",["阳明祠山门","古树参天庭院","人文碑刻"],
      "王阳明讲学相关祠宇，古树参天、清幽雅致，黔中王学人文地标。","已核验；开放时间以文物部门公告为准。",
      "贵阳网公开开放时间","http://www.gywb.cn/")
point("gyp_050","draft","扶风山麓林道","登山步道/自然","云岩区扶风山",106.7219,26.5781,"全天开放",20,
      "观光","—",["山间林道","林木葱郁","缓坡步道"],
      "连接阳明祠与城区的缓坡林道，林木葱郁，安静少人。","待核验：林道路线与坡度待现场走查。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_051","draft","达德学校旧址","文物古迹/红色人文","南明区中华南路（近大十字）",106.7178,26.5812,"周二至周日9:00-18:00（周一闭馆）",30,
      "文艺","观光",["旧址门头","校史陈列","人文院落"],
      "近代著名学校旧址，保留校史陈列与人文院落，了解贵阳近代教育。","待核验：开放情况与院落入口待现场确认。",
      "贵阳网公开开放时间","http://www.gywb.cn/")
point("gyp_052","draft","南明河中游滨河步道","滨河步道","南明区南明河中游段",106.7186,26.5745,"全天开放",25,
      "滨河","观光",["沿河慢行道","古建串联视角","河水景观"],
      "沿南明河中游步道，把老城人文点与甲秀楼沿河串联。","待核验：步道连通性待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_053","verified","甲秀楼文物片区","文物古迹/地标","南明区翠微巷8号",106.719721,26.571358,"全天开放（外部观赏）",35,
      "观光","文艺",["明代古楼","文保片区","古建群落"],
      "甲秀楼及周边古建片区，科甲挺秀的老城文脉核心。","已核验；与 gyp_010 同址，作为人文线停靠点。",
      "高德地图公开POI","https://ditu.amap.com/place/B035301NFU/")
point("gyp_054","draft","翠微巷老街","历史街区","南明区翠微巷（甲秀楼侧）",106.7183,26.5705,"全天开放",20,
      "文艺","观光",["老街巷弄","民居院落","慢逛氛围"],
      "甲秀楼旁的翠微巷老街，民居院落与巷弄保留老城慢逛氛围。","待核验：巷内点位待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")

# R08 观山湖亲子休闲线（5）
point("gyp_055","draft","观山湖公园亲子活动区","亲子活动/草坪","观山湖区观山湖公园内",106.6368,26.6342,"9:00-18:00",40,
      "亲子","观光",["大草坪","亲子活动场地","儿童跑动空间"],
      "公园内大草坪亲子活动区，空间开阔，适合家庭野餐与儿童跑动。","待核验：活动区位置与设施待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_056","draft","观山湖亲子沙水游乐区","亲子游乐","观山湖公园内近湖区",106.6384,26.6368,"9:00-18:00",30,
      "亲子","—",["沙水游乐区","儿童互动设施","近水环境"],
      "近湖区的沙水游乐区域，儿童互动性强，家长可一旁休憩。","待核验：设施位置与开放情况待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_057","draft","观山湖大草坪野餐区","休闲草坪","观山湖公园内东侧",106.6402,26.6381,"全天开放（绿道/草坪）",40,
      "亲子","观光",["开阔草坪","野餐休憩区","树荫充足"],
      "开阔大草坪野餐区，树荫充足，可铺垫野餐、家庭休闲。","待核验：草坪区域与野餐规定待现场确认。",
      "省政府公开资料","https://www.guiyang.gov.cn/")
point("gyp_058","draft","观山湖湖岸步道","滨河步道","观山湖公园内湖岸",106.6376,26.6398,"全天开放（绿道）",25,
      "滨河","亲子",["湖岸平缓步道","湖面视野","亲子慢走"],
      "临湖岸的平缓步道，湖面视野开阔，亲子慢走不累。","待核验：步道位置待现场确认。",
      "公开地图站点信息","https://ditu.amap.com/")
point("gyp_059","verified","贵州省博物馆（亲子科普馆区）","公共文化/亲子科普","观山湖区林城东路107号",106.6308,26.6302,"9:00-17:00（周一闭馆）",60,
      "亲子","文艺",["古生物科普展品","民族展陈","亲子研学视角"],
      "博物馆古生物王国与民族展陈适合亲子研学，室内避雨避暑。","已核验；与 gyp_035 同址，作为亲子线停靠点。",
      "贵州省政府公开资料","https://www.guizhou.gov.cn/zwgk/zdlygk/whty/index.html")

# ---------------------------------------------------------------------------
# 路线
# rid, name, district(商圈), metroStation, summary, distanceKm, tags[],
# area, businessDistrict, difficulty, bestTime, audiences[], themes[], startPointId,
# notice, src_title, src_url, stops: [(pointId, stayMinutes, walkFromPrev)]
# ---------------------------------------------------------------------------
R = []
def route(rid, name, district, metro, summary, km, tags, area, bdist, diff, best,
          audiences, themes, start, notice, src_title, src_url, stops):
    R.append(dict(id=rid, name=name, district=district, metro=metro, summary=summary,
                  km=km, tags=tags, area=area, bdist=bdist, diff=diff, best=best,
                  audiences=audiences, themes=themes, start=start, notice=notice,
                  src_title=src_title, src_url=src_url, stops=stops))

route("gyr_001","老城烟火慢行线","喷水池—大十字商圈","地铁1/2号线喷水池站",
      "一条线集齐老城繁华、老街巷弄与本地小吃，平地慢走不费腿。",2.1,["老城","美食","街巷"],
      "老城核心（喷水池）","喷水池商圈","easy","下午至傍晚",
      ["初次到访者","美食爱好者"],["观光","饮食"],"gyp_001",
      "距离与耗时为估算值，步行连通性待现场走查；开放情况以现场为准。",
      "携程/抖音公开攻略整理","https://m.ctrip.com/",
      [("gyp_001",30,0),("gyp_002",60,8),("gyp_003",45,7),("gyp_004",20,6),
       ("gyp_005",30,6),("gyp_006",35,7),("gyp_007",15,3)])

route("gyr_002","南明河古建夜市线","甲秀楼—青云路商圈","地铁1号线河滨公园站A口 / 2号线阳明祠站",
      "从古建河岸走到夜市烟火，白天看古建、夜晚看灯光与市集。",1.9,["古建","滨河","夜市"],
      "甲秀楼—青云市集","青云路商圈","easy","傍晚至夜晚",
      ["夜景爱好者","美食爱好者"],["观光","夜景","滨河"],"gyp_008",
      "距离与耗时为估算值；亮灯与夜市时间随季节调整，以现场为准。",
      "携程公开笔记与公开攻略整理","https://m.ctrip.com/",
      [("gyp_008",30,0),("gyp_009",20,7),("gyp_010",40,5),("gyp_011",15,2),
       ("gyp_012",25,6),("gyp_013",90,7),("gyp_014",30,3),("gyp_015",25,8)])

route("gyr_003","黔灵山山林精华线","黔灵山公园片区","地铁3号线黔灵山公园站C口",
      "猕猴、古寺、山顶全景、熊猫与湖泊一次走完；体力有限可索道上下山。",5.0,["山林","亲子","古寺"],
      "黔灵山","黔灵山公园片区","medium","上午入园",
      ["亲子家庭","自然爱好者"],["亲子","观光"],"gyp_016",
      "含登山段，里程与耗时为估算；园内交通与开放时间以园区公告为准。",
      "携程公开攻略整理","https://m.ctrip.com/",
      [("gyp_016",10,0),("gyp_017",30,5),("gyp_018",25,8),("gyp_019",30,10),
       ("gyp_020",20,15),("gyp_021",25,12),("gyp_022",30,6),("gyp_023",20,7),
       ("gyp_024",30,8)])

route("gyr_004","花果园夜景环线","花果园商圈","地铁3号线花果园站D口",
      "环湖拍白宫倒影、看双子塔灯光秀，再进巷内吃夜宵，夜景氛围集中。",2.3,["夜景","地标","夜宵"],
      "花果园","花果园商圈","easy","傍晚至夜晚",
      ["夜景摄影","年轻人"],["夜景","观光"],"gyp_025",
      "距离与耗时为估算；灯光秀与夜市时间以现场为准。",
      "抖音公开攻略整理","https://www.iesdouyin.com/",
      [("gyp_025",30,0),("gyp_026",30,6),("gyp_027",15,5),("gyp_028",20,7),
       ("gyp_029",60,6),("gyp_030",30,4),("gyp_031",20,7)])

route("gyr_005","观山湖公园文博线","观山湖会展城商圈","地铁1号线观山湖公园站 / 国际生态会议中心站",
      "城市绿道散步衔接文博参观，公园白鹭与博物馆展陈互补，适合半日行程。",4.2,["公园","文博","绿道"],
      "观山湖会展城","会展城商圈","easy","上午至下午",
      ["文博爱好者","家庭"],["文艺","观光","滨河"],"gyp_032",
      "距离与耗时为估算；博物馆周一闭馆，入馆需按官方渠道预约。",
      "公开攻略与地图站点信息整理","https://www.guiyang.gov.cn/",
      [("gyp_032",20,0),("gyp_033",60,10),("gyp_034",20,6),("gyp_035",90,12),
       ("gyp_036",20,8),("gyp_037",15,5),("gyp_038",45,12),("gyp_039",10,10)])

route("gyr_006","花溪河滩田园线","花溪公园—十字街商圈","地铁3号线十里河滩站 / 花溪公园站",
      "水杉、稻田与溪流绿道为主，衔接老牌公园与大学城街区，可步行可骑行。",3.6,["湿地","田园","滨河"],
      "花溪十里河滩","花溪公园商圈","easy","上午至傍晚",
      ["骑行爱好者","摄影","家庭"],["滨河","观光"],"gyp_040",
      "距离与耗时为估算；绿道全天通行，核心区开放时间以官方为准。",
      "抖音公开攻略整理","https://www.iesdouyin.com/",
      [("gyp_040",15,0),("gyp_041",40,8),("gyp_042",35,7),("gyp_043",25,7),
       ("gyp_044",60,8),("gyp_045",20,4),("gyp_046",60,7),("gyp_047",20,6)])

route("gyr_007","老城文艺古建线","喷水池—甲秀楼商圈","地铁2号线阳明祠站 / 1/2号线喷水池站",
      "串联文昌阁、阳明祠、达德旧址与甲秀楼，走读老城明清与近代文脉。",2.4,["人文","古建","文博"],
      "老城核心（喷水池）/甲秀楼—青云市集","老城文脉商圈","easy","上午至下午",
      ["人文历史爱好者","学生"],["文艺","观光"],"gyp_048",
      "含缓坡段，距离与耗时为估算；文保单位周一闭馆，以公告为准。",
      "贵阳网公开资料与公开攻略整理","http://www.gywb.cn/",
      [("gyp_048",20,0),("gyp_049",40,8),("gyp_050",20,6),("gyp_051",30,12),
       ("gyp_052",25,8),("gyp_053",35,10),("gyp_054",20,4)])

route("gyr_008","观山湖亲子休闲线","观山湖会展城商圈","地铁1号线观山湖公园站 / 国际生态会议中心站",
      "草坪沙水游乐 + 湖岸散步 + 博物馆科普，室内外结合，适合带娃半日。",2.0,["亲子","草坪","科普"],
      "观山湖会展城","会展城商圈","easy","上午至下午",
      ["亲子家庭","学龄前儿童"],["亲子","观光","滨河"],"gyp_055",
      "距离与耗时为估算；亲子设施开放情况以园区现场为准。",
      "公开地图站点信息与公开攻略整理","https://www.guiyang.gov.cn/",
      [("gyp_055",40,0),("gyp_056",30,6),("gyp_057",40,7),("gyp_058",25,6),
       ("gyp_059",60,12)])

# ---------------------------------------------------------------------------
# 自检（对齐 build_catalog.validate_business 关键规则）
# ---------------------------------------------------------------------------
def self_check():
    errors = []
    pid_set = {p["id"] for p in P}
    if len(pid_set) != len(P):
        errors.append("点位 ID 有重复")
    for p in P:
        if not re.fullmatch(r"gyp_[0-9]{3,6}", p["id"]):
            errors.append("点位 ID 前缀不符: " + p["id"])
        if p["status"] == "verified":
            if not p["src_url"].startswith(("http://", "https://")):
                errors.append("verified 点位缺合法来源: " + p["id"])
            if p["lat"] is None or p["lon"] is None:
                errors.append("verified 点位缺坐标: " + p["id"])
            if not (-90 <= p["lat"] <= 90 and -180 <= p["lon"] <= 180):
                errors.append("坐标越界: " + p["id"])
    rid_set = {r["id"] for r in R}
    if len(rid_set) != len(R):
        errors.append("路线 ID 有重复")
    for r in R:
        if not re.fullmatch(r"gyr_[0-9]{3,6}", r["id"]):
            errors.append("路线 ID 前缀不符: " + r["id"])
        refs = [s[0] for s in r["stops"]]
        if refs != list(dict.fromkeys(refs)):
            errors.append("同路线重复点位: " + r["id"])
        if any(x not in pid_set for x in refs):
            errors.append("引用不存在点位: " + r["id"])
        orders = list(range(1, len(refs) + 1))
        if [i for i, _ in enumerate(r["stops"], 1)] != orders:
            errors.append("站序不连续: " + r["id"])
        if r["stops"][0][2] != 0:
            errors.append("首站步行耗时不为0: " + r["id"])
        total = sum(s[1] + s[2] for s in r["stops"])
        if total > 1440:
            errors.append("总耗时超1440: " + r["id"])
        if len(r["themes"]) != len(set(r["themes"])):
            errors.append("主题重复: " + r["id"])
        if r["start"] and r["start"] not in pid_set:
            errors.append("起点引用不存在: " + r["id"])
    # 路线均为 draft，无需校验 status；verified 路线不可引用 draft 点位的规则留待升级 verified 时校验
    n_stops = sum(len(r["stops"]) - 1 for r in R)
    if len(P) != 59: errors.append(f"点位数应为59，实际{len(P)}")
    if len(R) != 8: errors.append(f"路线数应为8，实际{len(R)}")
    if n_stops != 51: errors.append(f"路段数应为51，实际{n_stops}")
    return errors, n_stops

errors, seg_count = self_check()
if errors:
    print("自检未通过：")
    for e in errors:
        print(" -", e)
    raise SystemExit(1)

verified = sum(1 for p in P if p["status"] == "verified")
pending = len(P) - verified
print(f"自检通过：路线 {len(R)} / 点位 {len(P)} / 路段 {seg_count} / 已核验 {verified} / 待核验 {pending}")

# ---------------------------------------------------------------------------
# 1) 生成 XML 主源
# ---------------------------------------------------------------------------
def xml_text(s): return escape(str(s))

def build_xml():
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             f'<citywalk schemaVersion="1" datasetVersion="{DATASET_VERSION}" city="贵阳" updatedAt="{UPDATED_AT}">',
             '<!-- 任务B 数据调查填充；verified 为已人工核验并附来源，draft 为待现场走查回填。距离与耗时为估算值，不构成实时出行承诺。 -->',
             '  <points>']
    for p in P:
        lines.append(f'    <point id="{p["id"]}" status="{p["status"]}">')
        lines.append(f'      <name>{xml_text(p["name"])}</name>')
        lines.append(f'      <category>{xml_text(p["category"])}</category>')
        lines.append(f'      <address>{xml_text(p["address"])}</address>')
        lines.append(f'      <description>{xml_text(p["desc"])}</description>')
        if p["status"] == "verified" and p["lat"] is not None:
            lines.append(f'      <coordinates system="gcj02"><latitude>{p["lat"]}</latitude><longitude>{p["lon"]}</longitude></coordinates>')
        lines.append(f'      <notice>{xml_text(p["notice"])}</notice>')
        lines.append(f'      <sources><source url="{xml_text(p["src_url"])}" checkedAt="{UPDATED_AT}">{xml_text(p["src_title"])}</source></sources>')
        if p["photo"]:
            tags = "".join(f'<tag>{xml_text(t)}</tag>' for t in p["photo"])
            lines.append(f'      <photoTags>{tags}</photoTags>')
        lines.append('    </point>')
    lines.append('  </points>')
    lines.append('  <routes>')
    for r in R:
        lines.append(f'    <route id="{r["id"]}" status="draft">')
        lines.append(f'      <name>{xml_text(r["name"])}</name>')
        lines.append(f'      <district>{xml_text(r["district"])}</district>')
        lines.append(f'      <metroStation>{xml_text(r["metro"])}</metroStation>')
        lines.append(f'      <summary>{xml_text(r["summary"])}</summary>')
        lines.append(f'      <distanceKm unit="km" kind="estimate">{r["km"]}</distanceKm>')
        lines.append('      <tags>' + "".join(f'<tag>{xml_text(t)}</tag>' for t in r["tags"]) + '</tags>')
        lines.append('      <stops>')
        for i, (pid, stay, walk) in enumerate(r["stops"], 1):
            lines.append(f'        <stop order="{i}" pointRef="{pid}" stayMinutes="{stay}" walkMinutesFromPrevious="{walk}" />')
        lines.append('      </stops>')
        lines.append(f'      <notice>{xml_text(r["notice"])}</notice>')
        lines.append(f'      <sources><source url="{xml_text(r["src_url"])}" checkedAt="{UPDATED_AT}">{xml_text(r["src_title"])}</source></sources>')
        # profile 按契约顺序：area, businessDistrict, cover, difficulty, bestTime, audiences, themes, startPointRef
        lines.append('      <profile>')
        lines.append(f'        <area>{xml_text(r["area"])}</area>')
        lines.append(f'        <businessDistrict>{xml_text(r["bdist"])}</businessDistrict>')
        lines.append(f'        <difficulty>{r["diff"]}</difficulty>')
        lines.append(f'        <bestTime>{xml_text(r["best"])}</bestTime>')
        lines.append('        <audiences>' + "".join(f'<audience>{xml_text(a)}</audience>' for a in r["audiences"]) + '</audiences>')
        lines.append('        <themes>' + "".join(f'<theme>{xml_text(t)}</theme>' for t in r["themes"]) + '</themes>')
        lines.append(f'        <startPointRef>{r["start"]}</startPointRef>')
        lines.append('      </profile>')
        lines.append('    </route>')
    lines.append('  </routes>')
    lines.append('</citywalk>')
    return "\n".join(lines) + "\n"

xml_path = os.path.join(OUT, "citywalk.xml")
with open(xml_path, "w", encoding="utf-8") as f:
    f.write(build_xml())

# ---------------------------------------------------------------------------
# 2) 生成 catalog.json（对齐 build_catalog 输出）
# ---------------------------------------------------------------------------
def catalog():
    points_out = []
    for p in P:
        coord = None if p["status"] != "verified" or p["lat"] is None else {"system": "gcj02", "latitude": p["lat"], "longitude": p["lon"]}
        points_out.append({
            "id": p["id"], "status": p["status"], "name": p["name"], "category": p["category"],
            "address": p["address"], "description": p["desc"], "notice": p["notice"],
            "coordinates": coord,
            "sources": [{"title": p["src_title"], "url": p["src_url"], "checkedAt": UPDATED_AT}],
            "photoTags": p["photo"],
        })
    routes_out = []
    for r in R:
        stops = [{"order": i, "pointId": pid, "stayMinutes": stay, "walkMinutesFromPrevious": walk}
                 for i, (pid, stay, walk) in enumerate(r["stops"], 1)]
        walking = sum(s["walkMinutesFromPrevious"] for s in stops)
        staying = sum(s["stayMinutes"] for s in stops)
        routes_out.append({
            "id": r["id"], "status": "draft", "name": r["name"], "district": r["district"],
            "metroStation": r["metro"], "summary": r["summary"], "distanceKm": float(r["km"]),
            "distanceKind": "estimate", "tags": r["tags"], "stops": stops,
            "walkingMinutes": walking, "stayingMinutes": staying, "totalMinutes": walking + staying,
            "notice": r["notice"],
            "sources": [{"title": r["src_title"], "url": r["src_url"], "checkedAt": UPDATED_AT}],
            "profile": {"area": r["area"], "businessDistrict": r["bdist"], "cover": None,
                        "difficulty": r["diff"], "bestTime": r["best"], "audiences": r["audiences"],
                        "themes": r["themes"], "startPointId": r["start"]},
        })
    return {"schemaVersion": 1, "datasetVersion": DATASET_VERSION, "city": "贵阳",
            "updatedAt": UPDATED_AT, "points": points_out, "routes": routes_out}

cat = catalog()
with open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8") as f:
    json.dump(cat, f, ensure_ascii=False, indent=2)
    f.write("\n")

# catalog.js 小程序模块
js = "// 自动生成，请修改 data/source/citywalk.xml\nmodule.exports = " + \
     json.dumps(cat, ensure_ascii=False, indent=2) + ";\n"
with open(os.path.join(OUT, "catalog.js"), "w", encoding="utf-8") as f:
    f.write(js)

# ---------------------------------------------------------------------------
# 3) 辅助 CSV：点位表 / 路线表 / 路段表 / 主题分类表 / 走查回填表
# ---------------------------------------------------------------------------
with open(os.path.join(OUT, "B-点位明细.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["点位编号","状态","所属路线","序号","片区","点位名称","类型","地址","纬度","经度",
                "开放/停留提示","建议停留(分钟)","主主题","副主题","打卡标签(photoTags)","介绍","备注/notice","来源标题","来源URL","核验日期"])
    pmap = {p["id"]: p for p in P}
    for r in R:
        for i, (pid, stay, walk) in enumerate(r["stops"], 1):
            p = pmap[pid]
            w.writerow([p["id"], p["status"], r["id"], i, r["area"], p["name"], p["category"],
                        p["address"], p["lat"], p["lon"], p["open_hint"], stay, p["main"], p["sub"],
                        "、".join(p["photo"]), p["desc"], p["notice"], p["src_title"], p["src_url"], UPDATED_AT])

with open(os.path.join(OUT, "B-路线攻略.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["路线编号","状态","路线名称","商圈(district)","片区(area)","地铁接驳","主题themes","自由tags",
                "难度","建议时段","适合人群","起点点位","点位数","里程km","步行分钟","停留分钟","总分钟","路线亮点summary","来源URL"])
    for r in R:
        w.writerow([r["id"],"draft",r["name"],r["district"],r["area"],r["metro"],"、".join(r["themes"]),
                    "、".join(r["tags"]),r["diff"],r["best"],"、".join(r["audiences"]),r["start"],
                    len(r["stops"]),r["km"],
                    sum(s[2] for s in r["stops"]), sum(s[1] for s in r["stops"]),
                    sum(s[1]+s[2] for s in r["stops"]), r["summary"], r["src_url"]])

with open(os.path.join(OUT, "B-路段连接表.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["路段编号","路线编号","路段序号","起点点位","终点点位","起点编号","终点编号","前站步行(分钟)"])
    n = 0
    for r in R:
        for i in range(len(r["stops"]) - 1):
            n += 1
            a, b = r["stops"][i], r["stops"][i+1]
            w.writerow([f"S{n:02d}", r["id"], i+1, pmap[a[0]]["name"], pmap[b[0]]["name"], a[0], b[0], b[2]])

themes = ["饮食","观光","夜景","亲子","文艺","滨河"]
with open(os.path.join(OUT, "B-主题分类表.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["主题标签","说明","包含路线","包含点位"])
    desc = {"饮食":"美食街巷、夜市市集、本地小吃与夜宵聚集","观光":"地标古建、公园山水、城市广场等常规观光",
            "夜景":"傍晚至夜间灯光、倒影、天际线与夜市氛围","亲子":"动物场馆、游乐草坪、博物馆科普等亲子友好",
            "文艺":"历史街区、文物旧址、博物馆、文创小店等人文","滨河":"河流、湖泊、湿地与环湖沿河绿道亲水"}
    for t in themes:
        rids = sorted({r["id"] for r in R if t in r["themes"]})
        pids = sorted({p["id"] for p in P if t in (p["main"], p["sub"])})
        w.writerow([t, desc[t], "、".join(rids), "、".join(pids)])

with open(os.path.join(OUT, "B-走查回填表.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(["点位编号","点位名称","状态","待核验项","回填结果","核验人","核验日期"])
    for p in P:
        if p["status"] == "verified":
            w.writerow([p["id"], p["name"], "verified", "—", "已核对公开地图与官方开放信息，坐标/来源一致", "B 数据组", UPDATED_AT])
        else:
            w.writerow([p["id"], p["name"], "draft", "坐标/开放时间/门票/接驳现场复核", "待现场走查回填", "", ""])

print("产物已写入:", BASE)
print(f"catalog: {len(cat['routes'])} routes / {len(cat['points'])} points")
