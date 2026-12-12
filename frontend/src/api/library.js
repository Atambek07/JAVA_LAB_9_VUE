import { http, query } from './http'

// Все обращения к бэкенду в одном месте: по этому файлу видно, какие эндпоинты использует интерфейс.
export const api = {
  login: (username, password) => http.post('/api/auth/login', { username, password }, { noRefresh: true }),
  register: (form) => http.post('/api/auth/register', form, { noRefresh: true }),
  refresh: (refreshToken) => http.post('/api/auth/refresh', { refreshToken }, { noRefresh: true }),
  logout: () => http.post('/api/auth/logout', undefined, { noRefresh: true }),

  searchBooks: ({ title, author, page = 0, size = 10 }) =>
    http.get(`/api/books/catalog${query({ title, author, page, size, sort: 'title' })}`),
  book: (isbn) => http.get(`/api/books/${encodeURIComponent(isbn)}`),
  bookDetails: (isbn) => http.get(`/api/books/${encodeURIComponent(isbn)}/details`),
  coverUrl: (isbn, small = false) => `/api/books/${encodeURIComponent(isbn)}/cover${small ? '?size=small' : ''}`,
  createBook: (book) => http.post('/api/books', book),
  updateBook: (isbn, book) => http.put(`/api/books/${encodeURIComponent(isbn)}`, book),
  deleteBook: (isbn) => http.del(`/api/books/${encodeURIComponent(isbn)}`),

  activeLoans: () => http.get(`/api/loans${query({ status: 'ACTIVE', size: 100, sort: 'dueOn,asc' })}`),
  issue: (cardNumber, isbn) => http.post('/api/loans', { cardNumber, isbn }),
  returnLoan: (id) => http.post(`/api/loans/${id}/return`),
  readers: () => http.get('/api/readers'),

  me: () => http.get('/api/me'),
  myLoans: () => http.get('/api/me/loans'),

  topBooks: (n = 5) => http.get(`/api/reports/top?n=${n}`),
  loansByCategory: () => http.get('/api/reports/by-category'),
  views: () => http.get('/api/reports/views'),
  reportFiles: () => http.get('/api/reports/files'),
  reportFile: (name) => http.get(`/api/reports/files/${encodeURIComponent(name)}`, { raw: true }),
}
