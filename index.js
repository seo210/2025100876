require('dotenv').config();
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const session = require('express-session');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60
    }
}));

// 로그인 여부 확인 미들웨어
function requireLogin(req, res, next) {
    if (!req.session || !req.session.userid) {
        return res.redirect('/users/login');
    }
    next();
}

// 루트 경로: 로그인 여부에 따라 분기
app.get('/', (req, res) => {
    if (req.session && req.session.userid) {
        return res.redirect('/board/list');
    }
    return res.redirect('/users/login');
});

app.use('/users', require('./routes/userRoutes'));
app.use('/board', requireLogin, require('./routes/boardRoutes'));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port:${PORT}`);
});