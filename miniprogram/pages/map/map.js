const maps=require('../../services/map'), repo=require('../../services/catalog');
// marker.id是视图内数字ID，pointId是业务ID；选中态一律用pointId，避免跨路线误选。
Page({
  data:{view:null,stops:[],selected:null,message:'',mapFailed:false,metros:[],station:'',metroRoutes:null},
  onLoad(options){
    const result=options.id?maps.routeView(options.id):maps.allPointsView();
    if(!result.ok){this.setData({message:result.message});return;}
    // 路线视图才有点位列表；全量视图只展示marker，stops留空。
    const detail=options.id?repo.detail(options.id):null;
    // orderHint只表达先后顺序，渲染为虚线并在页面标注，不冒充步行路径。
    const hint=result.data.orderHint;
    const orderLine=hint?[{points:hint.points,color:'#9bc4abAA',width:3,dottedLine:true}]:[];
    // 站名取自接驳描述文本，契约禁止把出口当坐标，故只列站名不做站点marker。
    // 站名读取失败不应阻断地图渲染，降级为空列表。
    let metros=[];
    try{metros=repo.facets({includeDrafts:true}).metros.filter(m=>m!=='全部');}catch(_){metros=[];}
    this.setData({view:result.data,stops:detail?detail.stops:[],orderLine,metros});
  },
  // 地铁站反查：默认只列已核验路线；当前数据全为draft时如实返回空列表。
  onMetroTap(e){
    const station=e.currentTarget.dataset.station;
    const result=maps.routesByMetro(station);
    if(!result.ok){this.setData({station,metroRoutes:null,message:result.message});return;}
    this.setData({station,metroRoutes:result.data.routes,message:''});
  },
  // 底图加载失败：给出提示并保留点位列表，不静默显示空白地图。
  onMapError(){this.setData({mapFailed:true,message:'地图底图加载失败，可先浏览下方点位列表'});},
  // 标记点击：markerId只用于在本次视图内查pointId，不作为业务ID使用。
  onMarkerTap(e){
    const marker=this.data.view&&this.data.view.markers.find(m=>m.id===e.detail.markerId);
    if(!marker){this.setData({message:'未找到对应点位'});return;}
    this.select(marker.pointId);
  },
  // 列表点击与标记点击走同一入口，保证两侧选中态一致。
  onStopTap(e){this.select(e.currentTarget.dataset.id);},
  select(pointId){
    const result=maps.pointDetail(pointId);
    if(!result.ok){this.setData({selected:null,message:result.message});return;}
    const data=result.data;
    this.setData({selected:data,message:data.coordinates?'':'该点位坐标尚未核验，暂不落图'});
  },
  async navigate(e){try{const result=await maps.openPoint(e.currentTarget.dataset.id);this.setData({message:result.message});}
    catch(_){this.setData({message:'导航失败，请稍后重试'});}}
});
