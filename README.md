# Artist Portfolio App

SQLite 기반의 작가 소개 및 포트폴리오 웹 애플리케이션입니다.

## 실행

```bash
npm start
```

기본 주소는 `http://localhost:3000`입니다.

## 주요 경로

- `/about`: 프로필 사진, 작가명, 소개 문구, 경력/수상/전시 이력, 문의 링크를 보여주는 작가소개 페이지
- `/portfolio`: Portrait, Landscape, Wedding, Commercial 등 카테고리별 작품 목록
- `/portfolio/:id`: 작품 제목, 설명, 촬영일, 장소, 카테고리, 작가를 보여주는 상세 페이지
- `/admin`: 작가소개, 포트폴리오 카테고리, 포트폴리오 항목 등록/수정/삭제 화면

## DB 설계

스키마는 `db/schema.sql`에 정의되어 있으며 다음 테이블을 사용합니다.

- `artists`: 작가 프로필과 소개, 경력/수상/전시 이력, 연락처
- `portfolio_categories`: 작품 카테고리 이름, 슬러그, 설명, 노출 순서
- `portfolio_items`: 작품 이미지와 메타데이터, 작가 및 카테고리 관계

애플리케이션 시작 시 SQLite DB가 `data/app.sqlite`에 생성되고 기본 샘플 데이터가 없으면 자동 등록됩니다.

## 테스트

```bash
npm test
```
