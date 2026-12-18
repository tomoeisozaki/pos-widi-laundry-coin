import axios from 'axios';

export async function requestHttp(url, token, options = {}) {
  const { body, headers, ...config } = options;
  let res;
  try {
    res = await axios.request({
      url,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers
      },
      data: body,
      responseType: 'text',
      validateStatus: () => true,
      ...config
    });
  } catch (err) {
    if (axios.isCancel(err)) throw err;
    throw new TypeError('Tidak dapat terhubung ke server. Periksa koneksi dan coba lagi.');
  }
  const ok = res.status >= 200 && res.status < 300;
  const contentType = res.headers['content-type'] || '';
  if (!contentType.includes('application/json')) {
    if (ok && options.responseType === 'blob') return res.data;
    const error = new Error(`Server mengembalikan tanggapan yang tidak sesuai (${res.status}).`);
    error.status = res.status;
    throw error;
  }
  const payload = JSON.parse(options.responseType === 'blob' ? await res.data.text() : res.data);
  if (!ok || payload.status === 'fail' || payload.status === 'error') {
    const err = new Error(payload.message || 'Terjadi kesalahan pada permintaan');
    err.status = res.status;
    throw err;
  }
  return payload;
}
