const titles = [
  '肖申克的救赎','海上钢琴师','千与千寻','星际穿越','花样年华','天堂电影院',
  '楚门的世界','怦然心动','寻梦环游记','机器人总动员','教父','阿甘正传',
  '布达佩斯大饭店','情书','重庆森林','罗马假日','飞屋环游记','菊次郎的夏天',
  '爱在黎明破晓前','放牛班的春天','少年派的奇幻漂流','天使爱美丽','心灵奇旅','雨人',
];
function demoFilms() {
  return titles.map((title,i)=>({
    id:'demo-'+i, title, status:['在看','想看','看过'][i%3], fav:i%3===0,
    date:'2024-'+String(1+Math.floor(i/8)).padStart(2,'0')+'-'+String(1+i%8).padStart(2,'0'),
    tags:'示例', poster:'',
    summary:'示例电影 · 滚动胶卷与时间轴，点选卡片切换大屏。添加第一部电影，开启你的私人放映厅。',
    demo:true,
  }));
}
module.exports = { demoFilms };
