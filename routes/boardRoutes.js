const express = require('express');
const router = express.Router();
const dbConn = require('../db/dbConnects');

// 로그인 여부 확인 미들웨어
function requireLogin(req, res, next) {
    if (req.session && req.session.userid) {
        return next();
    }
    return res.redirect('/users/login');
}

// 모든 게시판 경로에 세션 인증 적용
router.use(requireLogin);

// 글 목록 (페이지네이션 + 검색 기능)
router.get('/list', async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const search = (req.query.search || '').trim();
    const limit = 10;
    const offset = (page - 1) * limit;

    try {
        const whereSql = search ? 'WHERE title LIKE ? OR content LIKE ?' : '';
        const searchParams = search ? [`%${search}%`, `%${search}%`] : [];

        const [countRows] = await dbConn.query(`SELECT COUNT(*) AS total FROM board ${whereSql}`, searchParams);
        const totalPosts = countRows[0].total;
        const totalPages = Math.max(Math.ceil(totalPosts / limit), 1);
        const safePage = Math.min(page, totalPages);
        const safeOffset = (safePage - 1) * limit;

        const [posts] = await dbConn.query(
            `SELECT id, userid, title, views, created_at FROM board ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
            [...searchParams, limit, safeOffset]
        );

        res.render('list', {
            posts,
            userid: req.session.userid,
            name: req.session.name,
            currentPage: safePage,
            totalPages,
            search
        });
    } catch (err) {
        console.error('목록 조회 오류:', err);
        res.status(500).send('게시글 목록을 불러오는 중 오류가 발생했습니다.');
    }
});

// 글쓰기
router.route('/write')
    .get((req, res) => {
        res.render('write', { userid: req.session.userid });
    })
    .post(async (req, res) => {
        const { title, content } = req.body;
        const userid = req.session.userid;

        if (!title || !content) {
            return res.status(400).send('제목과 내용을 모두 입력해주세요.');
        }

        try {
            const sql = 'INSERT INTO board (userid, title, content, views, created_at) VALUES (?, ?, ?, 0, NOW())';
            await dbConn.query(sql, [userid, title, content]);
            return res.redirect('/board/list');
        } catch (err) {
            console.error('글쓰기 쿼리 오류:', err);
            return res.render('write_res', { error: true });
        }
    });

// 글보기 (작성자가 아닐 때만 조회수 증가, 원래 목록 페이지 번호 유지)
router.get('/view/:id', async (req, res) => {
    const postId = parseInt(req.params.id, 10);
    const page = parseInt(req.query.page, 10) || 1;
    const currentUser = req.session.userid;

    try {
        const [rows] = await dbConn.query('SELECT * FROM board WHERE id = ?', [postId]);
        if (rows.length === 0) {
            return res.status(404).send('게시글을 찾을 수 없습니다.');
        }

        const post = rows[0];
        if (post.userid !== currentUser) {
            await dbConn.query('UPDATE board SET views = views + 1 WHERE id = ?', [postId]);
            post.views += 1;
        }

        res.render('view', {
            post,
            userid: currentUser,
            page
        });
    } catch (err) {
        console.error('글보기 오류:', err);
        res.status(500).send('게시글을 불러오는 중 오류가 발생했습니다.');
    }
});

// 글수정
router.route('/edit/:id')
    .get(async (req, res) => {
        const postId = parseInt(req.params.id, 10);
        const page = parseInt(req.query.page, 10) || 1;

        try {
            const [rows] = await dbConn.query('SELECT * FROM board WHERE id = ?', [postId]);
            if (rows.length === 0) {
                return res.status(404).send('게시글을 찾을 수 없습니다.');
            }
            if (rows[0].userid !== req.session.userid) {
                return res.status(403).send('작성자만 수정할 수 있습니다.');
            }

            res.render('edit', { post: rows[0], page });
        } catch (err) {
            console.error('수정 폼 오류:', err);
            res.status(500).send('수정 화면을 불러오는 중 오류가 발생했습니다.');
        }
    })
    .post(async (req, res) => {
        const postId = parseInt(req.params.id, 10);
        const { title, content } = req.body;

        if (!title || !content) {
            return res.status(400).send('제목과 내용을 입력해주세요.');
        }

        try {
            const [rows] = await dbConn.query('SELECT * FROM board WHERE id = ?', [postId]);
            if (rows.length === 0) {
                return res.status(404).send('게시글을 찾을 수 없습니다.');
            }
            if (rows[0].userid !== req.session.userid) {
                return res.status(403).send('작성자만 수정할 수 있습니다.');
            }

            await dbConn.query(
                'UPDATE board SET title = ?, content = ?, updated_at = NOW() WHERE id = ?',
                [title, content, postId]
            );
            return res.redirect('/board/list');
        } catch (err) {
            console.error('글수정 오류:', err);
            res.status(500).send('게시글 수정 중 오류가 발생했습니다.');
        }
    });

// 글삭제
router.post('/delete/:id', async (req, res) => {
    const postId = parseInt(req.params.id, 10);

    try {
        const [rows] = await dbConn.query('SELECT * FROM board WHERE id = ?', [postId]);
        if (rows.length === 0) {
            return res.status(404).send('게시글을 찾을 수 없습니다.');
        }
        if (rows[0].userid !== req.session.userid) {
            return res.status(403).send('작성자만 삭제할 수 있습니다.');
        }

        await dbConn.query('DELETE FROM board WHERE id = ?', [postId]);
        return res.redirect('/board/list');
    } catch (err) {
        console.error('글삭제 오류:', err);
        res.status(500).send('게시글 삭제 중 오류가 발생했습니다.');
    }
});

module.exports = router;