function renderPosters({ group, guide, action, doubanPage }) {
  const collection = group(doubanPage,'豆瓣账号');
  action(collection,'豆瓣影仓','同步预览，核对并导入观影记录。','前往影仓', controls => controls.douban(), true);
  const posters = group(doubanPage,'海报缓存');
  action(posters,'本地海报','设置自动缓存、查看资源位置或修复全部海报。','管理海报', controls => controls.sync());
  guide(posters,'如何补齐缺失的海报？',[
    '在「管理海报」启用自动缓存，保存后到豆瓣影仓点击「同步预览」。',
    '如果预览仍显示默认封面，回到「管理海报」点击「修复全部海报」。',
    '检查并导入对应影片，已有海报会优先保留。也可在编辑记录中手动上传。',
  ]);
}

module.exports = { renderPosters };
