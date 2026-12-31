/* Hedef sabittir; yalnızca #gun-31 gibi gün bağlantısı yeni adrese taşınır. */
(() => {
  const h = /^#[a-z0-9-]{1,40}$/i.test(location.hash) ? location.hash : '';
  location.replace('https://yurtmenusu.github.io/' + h);
})();
