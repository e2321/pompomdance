// 自前のMQTT環境へ移行するときは全参加者で同じ接続先を設定する。
window.DOD_BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081",
];
