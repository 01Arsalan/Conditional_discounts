import React from "react";

export default function SliderToggle({ label, value, onChange }) {
    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
            }}
        >
            <span style={{ fontSize: "14px", fontWeight: 500 }}>{label}</span>
            <div
                onClick={() => onChange(!value)}
                style={{
                    width: "50px",
                    height: "25px",
                    background: value ? "#4CAF50" : "#ccc",
                    borderRadius: "25px",
                    position: "relative",
                    cursor: "pointer",
                    transition: "background 0.3s",
                }}
            >
                <div
                    style={{
                        position: "absolute",
                        top: "2px",
                        left: value ? "26px" : "2px",
                        width: "21px",
                        height: "21px",
                        background: "white",
                        borderRadius: "50%",
                        transition: "left 0.3s",
                    }}
                />
            </div>
        </div>
    );
}
