// 1. .env 파일에 적어둔 환경변수(DB 주소, 아이디, 비밀번호, DB 이름)를 불러옵니다.
require('dotenv').config();

// 2. Promise 기반 mysql2 모듈을 불러옵니다. (await 쿼리 쓰기 위함)
const mysql = require('mysql2/promise');

// 3. 데이터베이스 접속 정보를 설정합니다.
const dbConfig = {
    host: process.env.DBHOST,
    user: process.env.DBUSER,
    password: process.env.DBPASSWD,
    database: process.env.DATABASE,
    connectionLimit: 5
};

// 4. 연결 풀(Connection Pool)을 만들어 다른 라우터 파일에서 재사용하게 합니다.
const connPool = mysql.createPool(dbConfig);

// 5. 다른 파일(userRoutes.js, boardRoutes.js)에서 require('../db/dbConnects')로 쓸 수 있게 내보냅니다.
module.exports = connPool;