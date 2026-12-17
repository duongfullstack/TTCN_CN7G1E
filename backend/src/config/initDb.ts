import bcrypt from 'bcryptjs';
import pool from './db';

interface SeedCard {
  front_text: string;
  back_text: string;
  phonetic: string;
  example_sentence: string;
  repetitions?: number;
  interval?: number;
  ease_factor?: number;
  daysUntilReview?: number;
}

interface SeedDeck {
  title: string;
  description: string;
  category: string;
  accent_color: string;
  cards: SeedCard[];
}

const SEED_DECKS: SeedDeck[] = [
  {
    title: 'Tiếng Anh Chuyên Ngành IT',
    description:
      'Từ vựng cốt lõi về kiến trúc hệ thống, backend, API và quy trình phát triển phần mềm hiện đại.',
    category: 'Công nghệ thông tin',
    accent_color: '#6366f1',
    cards: [
      {
        front_text: 'Scalability',
        back_text: 'Khả năng mở rộng của hệ thống khi tải tăng',
        phonetic: '/ˌskeɪ.ləˈbɪl.ə.ti/',
        example_sentence: 'Microservices improve the scalability of large enterprise applications.',
        repetitions: 3,
        interval: 12,
        ease_factor: 2.6,
        daysUntilReview: 6,
      },
      {
        front_text: 'Latency',
        back_text: 'Độ trễ truyền dữ liệu trong mạng hoặc API',
        phonetic: '/ˈleɪ.tən.si/',
        example_sentence: 'Using a CDN significantly reduces latency for global users.',
        repetitions: 2,
        interval: 7,
        ease_factor: 2.5,
        daysUntilReview: 3,
      },
      {
        front_text: 'Middleware',
        back_text: 'Phần mềm/hàm trung gian xử lý request trước khi vào controller',
        phonetic: '/ˈmɪd.əl.weər/',
        example_sentence: 'Authentication middleware verifies the JWT token on every protected route.',
      },
      {
        front_text: 'Idempotent',
        back_text: 'Tính lũy đẳng (gọi nhiều lần cho cùng một kết quả)',
        phonetic: '/ˌaɪ.dəmˈpoʊ.tənt/',
        example_sentence: 'HTTP PUT and DELETE methods should be designed to be idempotent.',
      },
      {
        front_text: 'Concurrency',
        back_text: 'Xử lý đồng thời nhiều tác vụ trong cùng khoảng thời gian',
        phonetic: '/kənˈkɜːr.ən.si/',
        example_sentence: 'Proper locking prevents race conditions under high concurrency.',
      },
      {
        front_text: 'Serialization',
        back_text: 'Quá trình chuyển đổi đối tượng thành chuỗi JSON/byte để lưu hoặc truyền',
        phonetic: '/ˌsɪr.i.ə.laɪˈzeɪ.ʃən/',
        example_sentence: 'JSON serialization is essential when sending structured data over REST APIs.',
      },
      {
        front_text: 'Authentication',
        back_text: 'Xác thực danh tính người dùng',
        phonetic: '/ɔːˌθen.tɪˈkeɪ.ʃən/',
        example_sentence: 'Two-factor authentication adds an extra layer of security.',
        repetitions: 3,
        interval: 10,
        ease_factor: 2.55,
        daysUntilReview: 4,
      },
      {
        front_text: 'Refactoring',
        back_text: 'Tái cấu trúc mã nguồn để sạch hơn mà không đổi hành vi',
        phonetic: '/riːˈfæk.tər.ɪŋ/',
        example_sentence: 'Regular refactoring keeps technical debt under control.',
      },
    ],
  },
  {
    title: 'IELTS Vocabulary Band 7.0+',
    description:
      'Từ vựng học thuật ăn điểm cao cho bài thi IELTS Writing Task 2 và Speaking.',
    category: 'IELTS Academic',
    accent_color: '#10b981',
    cards: [
      {
        front_text: 'Ubiquitous',
        back_text: 'Phổ biến khắp mọi nơi, có mặt ở đâu cũng thấy',
        phonetic: '/juːˈbɪk.wɪ.təs/',
        example_sentence: 'Smartphones have become ubiquitous in modern urban life.',
        repetitions: 3,
        interval: 9,
        ease_factor: 2.5,
        daysUntilReview: 5,
      },
      {
        front_text: 'Mitigate',
        back_text: 'Làm giảm nhẹ, làm dịu bớt tác động xấu',
        phonetic: '/ˈmɪt.ɪ.ɡeɪt/',
        example_sentence: 'Governments must take urgent action to mitigate climate change.',
      },
      {
        front_text: 'Exacerbate',
        back_text: 'Làm trầm trọng thêm một vấn đề',
        phonetic: '/ɪɡˈzæs.ər.beɪt/',
        example_sentence: 'Rapid urbanization can exacerbate traffic congestion in major cities.',
      },
      {
        front_text: 'Pragmatic',
        back_text: 'Thực tế, thực dụng, chú trọng hiệu quả',
        phonetic: '/præɡˈmæt.ɪk/',
        example_sentence: 'Educators need a pragmatic approach to integrating AI in classrooms.',
        repetitions: 2,
        interval: 8,
        ease_factor: 2.5,
        daysUntilReview: 2,
      },
      {
        front_text: 'Resilient',
        back_text: 'Kiên cường, có khả năng phục hồi nhanh sau khó khăn',
        phonetic: '/rɪˈzɪl.i.ənt/',
        example_sentence: 'A resilient economy adapts quickly to global supply chain shocks.',
      },
      {
        front_text: 'Proliferate',
        back_text: 'Sinh sôi nảy nở, gia tăng nhanh chóng về số lượng',
        phonetic: '/prəˈlɪf.ə.reɪt/',
        example_sentence: 'Online learning platforms have proliferated over the past decade.',
      },
      {
        front_text: 'Unprecedented',
        back_text: 'Chưa từng có tiền lệ trước đây',
        phonetic: '/ʌnˈpres.ɪ.den.tɪd/',
        example_sentence: 'Remote work expanded at an unprecedented pace after 2020.',
      },
    ],
  },
  {
    title: 'Giao Tiếp Công Sở Thực Chiến',
    description:
      'Mẫu từ và cụm từ tự nhiên dùng hàng ngày trong họp nhóm, email và phối hợp dự án.',
    category: 'Giao tiếp',
    accent_color: '#f59e0b',
    cards: [
      {
        front_text: 'Follow up',
        back_text: 'Theo dõi tiếp, nhắc lại tiến độ sau một cuộc trao đổi',
        phonetic: '/ˈfɒl.oʊ ʌp/',
        example_sentence: 'I will follow up with the client tomorrow morning regarding the proposal.',
        repetitions: 3,
        interval: 14,
        ease_factor: 2.65,
        daysUntilReview: 7,
      },
      {
        front_text: 'Touch base',
        back_text: 'Liên hệ nhanh để cập nhật tình hình',
        phonetic: '/tʌtʃ beɪs/',
        example_sentence: 'Let us touch base on Friday to review the sprint progress.',
      },
      {
        front_text: 'Consensus',
        back_text: 'Sự đồng thuận chung của cả nhóm',
        phonetic: '/kənˈsen.səs/',
        example_sentence: 'After an hour of discussion, the team reached a consensus on the UI.',
      },
      {
        front_text: 'Delegate',
        back_text: 'Ủy quyền, phân giao nhiệm vụ cho người khác',
        phonetic: '/ˈdel.ɪ.ɡeɪt/',
        example_sentence: 'Effective managers know how to delegate tasks to the right people.',
      },
      {
        front_text: 'Streamline',
        back_text: 'Tinh gọn hóa quy trình để làm việc hiệu quả hơn',
        phonetic: '/ˈstriːm.laɪn/',
        example_sentence: 'Automation tools helped us streamline our onboarding workflow.',
      },
      {
        front_text: 'Collaborate',
        back_text: 'Hợp tác, phối hợp làm việc cùng nhau',
        phonetic: '/kəˈlæb.ə.reɪt/',
        example_sentence: 'Designers and engineers collaborate closely during product discovery.',
      },
      {
        front_text: 'Bandwidth',
        back_text: 'Quỹ thời gian hoặc sức lực còn trống để nhận thêm việc',
        phonetic: '/ˈbænd.wɪdθ/',
        example_sentence: 'I do not have enough bandwidth to take on another project this week.',
      },
    ],
  },
];

export async function initDb(): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        xp INT DEFAULT 0,
        level INT DEFAULT 1,
        streak_count INT DEFAULT 0,
        last_study_date DATE,
        daily_goal INT DEFAULT 15,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS decks (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(100) NOT NULL,
        description TEXT,
        category VARCHAR(50) DEFAULT 'Tiếng Anh',
        accent_color VARCHAR(20) DEFAULT '#6366f1',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS flashcards (
        id SERIAL PRIMARY KEY,
        deck_id INT REFERENCES decks(id) ON DELETE CASCADE,
        front_text TEXT NOT NULL,
        back_text TEXT NOT NULL,
        phonetic VARCHAR(100),
        example_sentence TEXT,
        repetitions INT DEFAULT 0,
        interval INT DEFAULT 1,
        ease_factor FLOAT DEFAULT 2.5,
        next_review TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS study_logs (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        study_date DATE NOT NULL DEFAULT CURRENT_DATE,
        cards_reviewed INT DEFAULT 0,
        xp_earned INT DEFAULT 0,
        UNIQUE(user_id, study_date)
      );
    `);

    // Safe idempotent demo seeding using ON CONFLICT DO NOTHING
    const passwordHash = await bcrypt.hash('123456', 10);

    await client.query(
      `INSERT INTO users (username, email, password_hash, xp, level, streak_count, last_study_date, daily_goal)
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE, $7)
       ON CONFLICT DO NOTHING`,
      ['duongfullstack', 'demo@flashlearn.com', passwordHash, 240, 3, 5, 15]
    );

    const demoUserRes = await client.query<{ id: number }>(
      `SELECT id FROM users WHERE email = $1 LIMIT 1`,
      ['demo@flashlearn.com']
    );
    const demoUserId = demoUserRes.rows[0]?.id;

    if (demoUserId) {
      const deckCountRes = await client.query<{ count: string }>(
        `SELECT COUNT(*) AS count FROM decks WHERE user_id = $1`,
        [demoUserId]
      );
      const existingDeckCount = Number(deckCountRes.rows[0]?.count ?? 0);

      if (existingDeckCount === 0) {
        for (const deck of SEED_DECKS) {
          const deckInsert = await client.query<{ id: number }>(
            `INSERT INTO decks (user_id, title, description, category, accent_color)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [demoUserId, deck.title, deck.description, deck.category, deck.accent_color]
          );
          const deckId = deckInsert.rows[0].id;

          for (const card of deck.cards) {
            const reps = card.repetitions ?? 0;
            const interval = card.interval ?? 1;
            const easeFactor = card.ease_factor ?? 2.5;
            const daysUntilReview = card.daysUntilReview ?? 0;

            await client.query(
              `INSERT INTO flashcards (
                 deck_id, front_text, back_text, phonetic, example_sentence,
                 repetitions, interval, ease_factor, next_review
               )
               VALUES (
                 $1, $2, $3, $4, $5,
                 $6, $7, $8,
                 NOW() + ($9 || ' days')::INTERVAL
               )`,
              [
                deckId,
                card.front_text,
                card.back_text,
                card.phonetic,
                card.example_sentence,
                reps,
                interval,
                easeFactor,
                String(daysUntilReview),
              ]
            );
          }
        }
      }

      const logEntries: Array<{ daysAgo: number; cards: number; xp: number }> = [
        { daysAgo: 29, cards: 8, xp: 80 },
        { daysAgo: 27, cards: 14, xp: 150 },
        { daysAgo: 26, cards: 10, xp: 110 },
        { daysAgo: 24, cards: 18, xp: 200 },
        { daysAgo: 22, cards: 6, xp: 60 },
        { daysAgo: 21, cards: 16, xp: 175 },
        { daysAgo: 19, cards: 12, xp: 130 },
        { daysAgo: 17, cards: 22, xp: 245 },
        { daysAgo: 15, cards: 9, xp: 95 },
        { daysAgo: 14, cards: 15, xp: 165 },
        { daysAgo: 12, cards: 7, xp: 75 },
        { daysAgo: 10, cards: 20, xp: 220 },
        { daysAgo: 8, cards: 11, xp: 120 },
        { daysAgo: 6, cards: 15, xp: 160 },
        { daysAgo: 4, cards: 12, xp: 135 },
        { daysAgo: 3, cards: 16, xp: 170 },
        { daysAgo: 2, cards: 19, xp: 210 },
        { daysAgo: 1, cards: 15, xp: 165 },
        { daysAgo: 0, cards: 6, xp: 70 },
      ];

      for (const entry of logEntries) {
        await client.query(
          `INSERT INTO study_logs (user_id, study_date, cards_reviewed, xp_earned)
           VALUES ($1, CURRENT_DATE - $2::INT, $3, $4)
           ON CONFLICT (user_id, study_date) DO NOTHING`,
          [demoUserId, entry.daysAgo, entry.cards, entry.xp]
        );
      }
    }

    await client.query('COMMIT');
    console.log('Database initialized successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Database initialization error:', err);
    throw err;
  } finally {
    client.release();
  }
}
