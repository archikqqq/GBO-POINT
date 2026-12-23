---
name: ГБО точка
description: Студийная подача оборудования и фотографии работ автосервиса в Королёве
colors:
  accent: "#ff671c"
  accent-hover: "#ff884e"
  on-accent: "#120e0a"
  highlight-dark: "#ff793c"
  highlight-light: "#b83b00"
  canvas-dark: "#111214"
  canvas-light: "#fafafa"
  surface-dark: "#1b1d20"
  surface-light: "#ebecef"
  ink-dark: "#f7f8fa"
  ink-light: "#141518"
  muted-dark: "#b6b9bf"
  muted-light: "#51555b"
  line-dark: "#ffffff30"
  line-light: "#15181b30"
  outline-dark: "#ffffff60"
  outline-light: "#15181b65"
typography:
  display:
    fontFamily: "Golos, sans-serif"
    fontSize: "clamp(2rem,min(3.13vw,5.25svh),4.3rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.04em"
  headline:
    fontFamily: "Golos, sans-serif"
    fontSize: "clamp(2.4rem,5.1vw,5.3rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.04em"
  title:
    fontFamily: "Golos, sans-serif"
    fontSize: "clamp(1.25rem,1.8vw,1.85rem)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-.03em"
  body:
    fontFamily: "Golos, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Golos, sans-serif"
    fontSize: ".96rem"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  button: "100px"
  thumb: "50%"
spacing:
  gap: "12px"
  gutter: "clamp(20px, 4.65vw, 112px)"
  section: "clamp(60px, 7.8vw, 128px)"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: ".8rem 1.45rem"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-outline:
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: ".8rem 1.45rem"
  button-round:
    rounded: "{rounded.button}"
    size: "52px"
  navigation-link:
    padding: "10px 0"
  range:
    height: "48px"
    width: "100%"
  range-thumb:
    backgroundColor: "{colors.accent}"
    rounded: "{rounded.thumb}"
---
# ГБО точка

## Overview

**«Предметная съёмка в студии»**

Крупный силуэт баллона перекрывает часть фирменной надписи. Мягкий свет подчёркивает фактуру покрытия и оранжевую полосу.

WebGL 2 в реальном времени отрисовывает одну модель в четырёх ракурсах с непрерывным движением камеры. В каталоге и галерее посетитель видит фотографии работ сервиса.

- Сигнальный оранжевый на нейтральном фоне
- Плотные заголовки и свободные поля
- Прямоугольные фотографии и круглые кнопки управления

## Colors

**Один акцент в обеих темах.** Сигнальный оранжевый выделяет звонок, знак, шкалы и активную вкладку. Для ссылок, суммы экономии и фокуса используйте более тёмный оттенок на светлом фоне и более светлый на графитовом.

В каждой теме фон калькулятора и контактов отличается от основного. Приглушённый текст служит для пояснений, полупрозрачные линии разделяют строки.

## Typography

Golos Text набран локальным шрифтом Golos. Название на первом экране вычерчено в SVG. Заголовки разделов крупнее заголовка услуги, описания в каталоге занимают до 66 знаков по ширине.

**Ровные колонки цифр.** В калькуляторе и счётчике ракурсов используйте табличные цифры.

## Layout

Шапка и первая сцена занимают всю ширину за вычетом полей. Основная колонка ограничена 1440 px. При ширине до 1020 px навигация сворачивается в меню, до 760 px услуги, расчёт и контакты выстраиваются в одну колонку.

## Elevation & Depth

Под корпусом лежит рассеянная тень. На крупном плане она уходит вместе с надписью. В остальных разделах глубину передают смена фона и тонкие разделители.

## Shapes

У фотографий прямые углы. У текстовых кнопок полукруглые торцы, у стрелок и переключателя темы круглый контур.

## Components

- Кнопка звонка при наведении светлеет. У контурной кнопки расчёта и стрелок фон и текст меняются цветами. Клавиатурный фокус обозначен рамкой 3 px с отступом 4 px.
- Выбранную вкладку услуг подчёркивает полоса 3 px. У ползунка калькулятора цветом заполнен пройденный отрезок.
- Прокрутка и стрелки меняют ракурс. Перетаскивание вращает корпус, кнопка паузы останавливает автодвижение. Тема следует настройке системы до ручного выбора и раскрывается от переключателя, если браузер поддерживает переход.

## Do's and Don'ts

- Сохраняйте доступ к звонку и расчёту при любом ракурсе.
- Отключайте анимацию переходов при запросе на уменьшение движения.
- Для галереи используйте фотографии реальных работ сервиса.
