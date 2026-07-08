async function check() {
  try {
    const res = await fetch('https://odoo1uob.visiniaga.com/xmlrpc/2/common', { redirect: 'manual' });
    console.log('Status:', res.status);
    console.log('Location:', res.headers.get('location'));
  } catch (e) {
    console.error(e);
  }
}
check();
