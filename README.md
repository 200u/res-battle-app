# レスバトル Pro - オンライン議論バトルゲーム

友達とオンラインで議論バトルができるリアルタイムゲームです。様々な議題について、制限時間内にメッセージを送り合って討論します。

## 🎮 機能

- **リアルタイムマルチプレイ**: WebSocket を使用したリアルタイム通信
- **ランダム議題**: 20種類以上の議題からランダムに出題
- **統計機能**: プレイヤーの戦績を記録・表示
- **ランキング**: 全プレイヤーの勝率ランキング
- **レスポンシブデザイン**: PC・タブレット・スマートフォン対応

## 🚀 さっそく遊ぶ

https://res-battle-app.railway.app にアクセスしてください！

友達に URL を送り、同じルームIDで参加することでバトルができます。

## 📋 セットアップ（ローカル）

### 必要なもの
- Node.js 18 以上

### インストール

```bash
git clone https://github.com/your-username/res-battle-app.git
cd res-battle-app
npm install
npm start
```

ブラウザで http://localhost:3000 にアクセスしてください。

## 🌐 デプロイ（Railway.app）

最も簡単なデプロイ方法です。

### 1. GitHub にコードをプッシュ

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/your-username/res-battle-app.git
git branch -M main
git push -u origin main
```

### 2. Railway にデプロイ

1. https://railway.app にアクセス
2. GitHub でサインアップ/ログイン
3. "New Project" → "Deploy from GitHub repo" を選択
4. このリポジトリを選択
5. デプロイ完了！自動で公開 URL が生成されます

### 3. 友達をシェア

生成された URL を友達に送信してください。

## 🎮 ゲームルール

1. **マッチング**: 「ランダムマッチ」でプレイヤーを探すか、友達と「ルーム作成」で遊ぶ
2. **議題表示**: ゲーム開始時にランダムな議題が表示されます
3. **ターン制バトル**: 各プレイヤーが交互に 60 秒以内にメッセージを送ります
4. **10 ラウンド**: 各プレイヤー 5 ターンずつ、合計 10 メッセージで終了
5. **投票**: 両プレイヤーが相手に 1～5 点を投票
6. **勝敗判定**: 投票スコアが高いプレイヤーが勝利

## 📊 プロフィール機能

- 戦績統計（勝利数・敗北数・勝率）
- 平均スコア
- ランキング（全プレイヤー中の順位）
- ローカルストレージに自動保存

## 🛠️ 技術スタック

- **フロントエンド**: HTML5, CSS3, Vanilla JavaScript
- **バックエンド**: Node.js, Express.js
- **リアルタイム通信**: Socket.IO
- **UI フレームワーク**: Bootstrap 5
- **アイコン**: Font Awesome

## 📝 ライセンス

ISC

## 🤝 貢献

バグ報告や機能提案は Issue を作成してください！

---

楽しいレスバトルを！🎯
