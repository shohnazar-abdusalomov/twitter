import { useEffect, useState } from "react";
import api from "./api";

export default function App() {
  const [posts, setPosts] = useState([]);
  const [text, setText] = useState("");

  const load = async () => {
    const res = await api.get("/posts");
    setPosts(res.data);
  };

  const post = async () => {
    await api.post("/posts", { content: text });
    setText("");
    load();
  };

  const like = async (id) => {
    await api.post(`/like/${id}`);
    load();
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div style={{ maxWidth: 600, margin: "auto" }}>
      <h2>Mini Twitter PRO</h2>

      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="What's happening?"
      />
      <button onClick={post}>Tweet</button>

      {posts.map((p) => (
        <div key={p.id} style={{ borderBottom: "1px solid #ccc" }}>
          <b>@{p.username}</b>
          <p>{p.content}</p>
          <button onClick={() => like(p.id)}>❤️ {p.likes}</button>
        </div>
      ))}
    </div>
  );
}
