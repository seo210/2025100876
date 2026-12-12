const express = require('express');
const router = express.Router();
const dbConn = require('../db/dbConnects');

// 회원가입
router.route('/reg')
    .get((req, res) => {
        res.render('register');
    })
    .post(async (req, res) => {
        const { userid, passwd, name, email } = req.body;
        if (!userid || !passwd || !name || !email) {
            return res.status(400).send('필수값이 입력되지 않았습니다.');
        }

        try {
            const [rows] = await dbConn.query(
                'SELECT * FROM user WHERE userid = ?',
                [userid]
            );
            if (rows.length > 0) {
                return res.render('register_res', {
                    error: true,
                    msg: '이미 사용중인 아이디 입니다.'
                });
            }
        } catch (err) {
            console.error('select 쿼리 실행 오류 발생 : ', err);
            return res.status(400).send('쿼리 실행 오류');
        }

        try {
            await dbConn.query(
                "INSERT INTO user VALUES (?, password(?), ?, ?, now())",
                [userid, passwd, name, email]
            );
            return res.render('register_res', {
                error: false,
                name
            });
        } catch (err) {
            console.error('쿼리 오류 실행', err);
            return res.status(400).send('쿼리 실행 오류');
        }
    });

// 로그인
router.route('/login')
    .get((req, res) => {
        if (req.session && req.session.userid) {
            return res.redirect('/board/list');
        }
        res.render('login');
    })
    .post(async (req, res) => {
        const { userid, passwd } = req.body;
        if (!userid || !passwd) {
            return res.status(400).send('필수값이 입력되지 않았습니다.');
        }

        try {
            const [rows] = await dbConn.query(
                "SELECT * FROM user WHERE userid = ? AND passwd = password(?)",
                [userid, passwd]
            );
            if (rows.length === 0) {
                return res.render('login_res', {
                    error: true,
                    msg: '아이디 또는 비밀번호가 일치하지 않습니다.'
                });
            }

            req.session.userid = rows[0].userid;
            req.session.name = rows[0].name;

            return res.render('login_res', {
                error: false,
                name: rows[0].name
            });
        } catch (err) {
            console.error('select 쿼리 실행 오류 발생 : ', err);
            return res.status(400).send('쿼리 실행 오류');
        }
    });

// 로그아웃 (추가 기능)
router.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/users/login');
    });
});

// 사용자 정보
router.get('/info', (req, res) => {
    const userid = req.session.userid;
    const name = req.session.name;
    if (!userid || !name) {
        return res.status(401).send('로그인이 필요합니다');
    }
    return res.status(200).send(`사용자 정보 : ${userid} / ${name}`);
});

module.exports = router;