CREATE DATABASE IF NOT EXISTS student_risk;
USE student_risk;

CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER NOT NULL AUTO_INCREMENT,
    created_at DATETIME NOT NULL,
    inputs JSON NOT NULL,
    probability FLOAT NOT NULL,
    label INTEGER NOT NULL,
    risk_level VARCHAR(20) NOT NULL,
    PRIMARY KEY (id)
);
