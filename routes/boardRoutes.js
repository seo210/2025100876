const express = require('express');
const router = express.Router();
const dbConn = require('../db/dbConnects');

const PAGE_SIZE = 10;

// 글 목록 (페이지네이션 + 검색)
router.get('/list', async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const keyword = (req.query.keyword || '').trim();
    const offset = (page - 1) * PAGE_SIZE;

    try {
        let whereSql = '';
        let params = [];
        if (keyword) {
            whereSql = 'WHERE title LIKE ? OR userid LIKE ?';
            params = [`%${keyword}%`, `%${keyword}%`];
        }

        const [countRows] = await dbConn.query(
            `SELECT COUNT(*) AS total FROM board ${whereSql}`,
            params
        );
        const totalCount = countRows[0].total;
        const totalPages = Math.max(Math.ceil(totalCount / PAGE_SIZE), 1);
        const safePage = Math.min(page, totalPages);
        const safeOffset = (safePage - 1) * PAGE_SIZE;

        const [posts] = await dbConn.query(
            `SELECT id, userid, title, hit, created_at FROM board ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
            [...params, PAGE_SIZE, safeOffset]
        );

        res.render('list', {
            posts,
            currentPage: safePage,
            totalPages,
            keyword,
            userid: req.session.userid,
            name: req.session.name
        });
    } catch (err) {
        console.error('목록 조회 오류:', err);
        res.status(500).send('게시글 목록을 불러오는 중 오류가 발생했습니다.');
    }
});

// 글쓰기
router.route('/write')
    .get((req, res) => {
        res.render('write', {
            userid: req.session.userid,
            name: req.session.name
        });
    })
    .post(async (req, res) => {
        const { title, content } = req.body;
        const userid = req.session.userid;

        if (!title || !content) {
            return res.status(400).send('제목과 내용을 모두 입력해 주세요.');
        }

        try {
            await dbConn.query(
                'INSERT INTO board (userid, title, content, hit, created_at) VALUES (?, ?, ?, 0, NOW())',
                [userid, title.trim(), content.trim()]
            );
            return res.redirect('/board/list');
        } catch (err) {
            console.error('글쓰기 쿼리 오류:', err);
            return res.status(500).send('글 등록 중 오류가 발생했습니다.');
        }
    });

// 글보기 (작성자가 아닐 때만 조회수 증가)
router.get('/view/:id', async (req, res) => {
    const postId = parseInt(req.params.id, 10);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const keyword = (req.query.keyword || '').trim();

    if (!postId) {
        return res.status(400).send('잘못된 게시글 번호입니다.');
    }

    try {
        const [rows] = await dbConn.query('SELECT * FROM board WHERE id = ?', [postId]);
        if (rows.length === 0) {
            return res.status(404).send('게시글을 찾을 수 없습니다.');
        }

        const post = rows[0];
        if (post.userid !== req.session.userid) {
            await dbConn.query('UPDATE board SET hit = hit + 1 WHERE id = ?', [postId]);
            post.hit += 1;
        }

        res.render('view', {
            post,
            page,
            keyword,
            userid: req.session.userid,
            isAuthor: post.userid === req.session.userid
        });
    } catch (err) {
        console.error('글보기 오류:', err);
        res.status(500).send('게시글을 불러오는 중 오류가 발생했습니다.');
    }
});

// 글수정 (작성자만 가능)
router.route('/edit/:id')
    .get(async (req, res) => {
        const postId = parseInt(req.params.id, 10);
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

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
            console.error('수정 폼 조회 오류:', err);
            res.status(500).send('수정 화면을 불러오는 중 오류가 발생했습니다.');
        }
    })
    .post(async (req, res) => {
        const postId = parseInt(req.params.id, 10);
        const { title, content } = req.body;

        if (!title || !content) {
            return res.status(400).send('제목과 내용을 모두 입력해 주세요.');
        }

        try {
            const [rows] = await dbConn.query('SELECT userid FROM board WHERE id = ?', [postId]);
            if (rows.length === 0) {
                return res.status(404).send('게시글을 찾을 수 없습니다.');
            }
            if (rows[0].userid !== req.session.userid) {
                return res.status(403).send('작성자만 수정할 수 있습니다.');
            }

            await dbConn.query(
                'UPDATE board SET title = ?, content = ? WHERE id = ?',
                [title.trim(), content.trim(), postId]
            );
            return res.redirect('/board/list');
        } catch (err) {
            console.error('글수정 오류:', err);
            res.status(500).send('글 수정 중 오류가 발생했습니다.');
        }
    });

// 글삭제 (작성자만 가능)
router.post('/delete/:id', async (req, res) => {
    const postId = parseInt(req.params.id, 10);

    try {
        const [rows] = await dbConn.query('SELECT userid FROM board WHERE id = ?', [postId]);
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
        res.status(500).send('글 삭제 중 오류가 발생했습니다.');
    }
});

module.exports = router;