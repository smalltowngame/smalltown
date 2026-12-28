CREATE DATABASE IF NOT EXISTS smalltown CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smalltown;

CREATE TABLE IF NOT EXISTS smltown_games (
    id int(11) UNSIGNED NOT NULL AUTO_INCREMENT,
    name varchar(255) UNIQUE NOT NULL,
    password varchar(255),
    type varchar(255) DEFAULT 'mafia-werewolf',
    status int(11) NOT NULL DEFAULT 0,
    cards text,
    night varchar(255),
    timeStart bigint(20),
    time bigint(20),
    dayTime int(11),
    openVoting int(1),
    endTurn int(1) DEFAULT 1,
    players int(11),
    ISO varchar(255),
    lastConnection timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    public int(1) DEFAULT 1,
    PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS smltown_players (
    id varchar(255) UNIQUE NOT NULL,
    email varchar(255),
    name varchar(255),
    lang varchar(255),
    ISO varchar(255),
    picture varchar(255),
    type varchar(255),
    socialId varchar(255) UNIQUE,
    facebook varchar(255) UNIQUE,
    gameId int(11),
    friends text,
    reply text,
    websocket int(11) DEFAULT 0,
    lastConnection timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS smltown_plays (
    id int(11) UNSIGNED NOT NULL AUTO_INCREMENT,
    userId varchar(255) NOT NULL,
    gameId int(11) UNSIGNED NOT NULL,
    admin int(11) NOT NULL DEFAULT -1,
    card varchar(255),
    rulesPHP text,
    rulesJS text,
    status int(11),
    sel int(11),
    message text,
    social varchar(255),
    reply text,
    PRIMARY KEY (id)
);
