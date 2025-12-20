"use client";

import { useState, useEffect } from "react";
import { List, Input, Card, Space, Rate, Modal } from "antd";
import {
    LikeOutlined,
    DislikeOutlined,
    LikeFilled,
    DislikeFilled,
    StarFilled,
} from "@ant-design/icons";

const { TextArea } = Input;


export interface CommentType {
    id: number;
    name: string; // ism qo‘shildi
    text: string;
    likes: number;
    dislikes: number;
    rating: number;
    userAction?: "like" | "dislike" | null;
}

interface CommentSectionProps {
    activeComment: boolean;
    setActiveComment: (val: boolean) => void;
}

export const CommentSection = ({ activeComment, setActiveComment }: CommentSectionProps) => {
    const [comments, setComments] = useState<CommentType[]>([]);
    const [name, setName] = useState("");
    const [text, setText] = useState("");
    const [rating, setRating] = useState(0);

    // Backenddan olish
    useEffect(() => {
        fetch("http://192.168.100.133:4000/comments")
            .then(res => res.json())
            .then(data => setComments(data.map((c: CommentType) => ({ ...c, userAction: null }))));
    }, []);

    // Socket listen

    const addComment = async () => {
        if (!text.trim() || !name.trim()) return;

        const newComment = { name, text, likes: 0, dislikes: 0, rating, userAction: null };
        const res = await fetch("http://192.168.100.133:4000/comments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newComment),
        });
        const saved = await res.json();
        setComments([saved, ...comments]);

        setText("");
        setName("");
        setRating(0);
    };

    const handleLike = async (id: number) => {
        const comment = comments.find(c => c.id === id);
        if (!comment) return;

        let newLikes = comment.likes, newDislikes = comment.dislikes;
        let newAction: "like" | "dislike" | null = comment.userAction || null;

        if (comment.userAction === "like") { newLikes--; newAction = null; }
        else if (comment.userAction === "dislike") { newLikes++; newDislikes--; newAction = "like"; }
        else { newLikes++; newAction = "like"; }

        const res = await fetch(`http://192.168.100.133:4000/comments/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ likes: newLikes, dislikes: newDislikes })
        });
        const updated = await res.json();
        const finalComment = { ...updated, userAction: newAction };
        setComments(comments.map(c => c.id === id ? finalComment : c));
    };

    const handleDislike = async (id: number) => {
        const comment = comments.find(c => c.id === id);
        if (!comment) return;

        let newLikes = comment.likes, newDislikes = comment.dislikes;
        let newAction: "like" | "dislike" | null = comment.userAction || null;

        if (comment.userAction === "dislike") { newDislikes--; newAction = null; }
        else if (comment.userAction === "like") { newLikes--; newDislikes++; newAction = "dislike"; }
        else { newDislikes++; newAction = "dislike"; }

        const res = await fetch(`http://192.168.100.133:4000/comments/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ likes: newLikes, dislikes: newDislikes })
        });
        const updated = await res.json();
        const finalComment = { ...updated, userAction: newAction };
        setComments(comments.map(c => c.id === id ? finalComment : c));
    };

    return (
        <Modal
            open={activeComment}
            onCancel={() => setActiveComment(false)}
            onOk={addComment}
            width={600}
            style={{ padding: "16px 24px" }}
            okText="Add Comment"
        >
            <Space direction="vertical" style={{ width: "100%" }}>
                {/* Ism input */}


                {/* Rating */}

                {/* Comment list */}
                <div style={{ maxHeight: 300, overflowY: "auto", marginTop: 12 }}>
                    <List
                        itemLayout="vertical"
                        dataSource={comments}
                        renderItem={item => (
                            <Card key={item.id} style={{ marginBottom: 12, paddingTop: 12, paddingBottom: 12 }}>
                                <div style={{ position: "absolute", top: 12, right: 12 }}>
                                    <Rate disabled defaultValue={item.rating} character={<StarFilled />} />
                                </div>
                                <div style={{ fontWeight: "bold", marginBottom: 4 }}>{item.name}</div>
                                {item.text}
                                <Space>
                                    <span onClick={() => handleLike(item.id)} style={{ cursor: "pointer" }}>
                                        {item.userAction === "like" ? <LikeFilled /> : <LikeOutlined />} {item.likes}
                                    </span>
                                    <span onClick={() => handleDislike(item.id)} style={{ cursor: "pointer" }}>
                                        {item.userAction === "dislike" ? <DislikeFilled /> : <DislikeOutlined />} {item.dislikes}
                                    </span>
                                </Space>
                            </Card>
                        )}
                    />
                </div>
            </Space>
           <div className={"mt-[15px]"}>
               <Input
                   placeholder="Ismingiz"
                   value={name}
                   onChange={e => setName(e.target.value)}
                   style={{ fontSize: 16, marginBottom: 8 }}
               />

               {/* Comment text */}
               <TextArea
                   rows={3}
                   placeholder="Add comment…"
                   value={text}
                   onChange={e => setText(e.target.value)}
                   style={{ fontSize: 16 }}
               />
               <Rate value={rating} onChange={v => setRating(v)} character={<StarFilled />} />
           </div>

        </Modal>
    );
};
