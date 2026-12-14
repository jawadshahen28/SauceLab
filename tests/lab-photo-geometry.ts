import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** Use the real interactive ellipse and browser CTM, independent of CSS viewport size. */
export async function stirEllipse(page: Page) {
  return page.locator('[data-stage=manual-stir-area]').evaluate((ellipse: SVGEllipseElement) => {
    const matrix = ellipse.getScreenCTM()!, center = new DOMPoint(ellipse.cx.baseVal.value, ellipse.cy.baseVal.value).matrixTransform(matrix);
    return { x: center.x, y: center.y, rx: ellipse.rx.baseVal.value * Math.abs(matrix.a), ry: ellipse.ry.baseVal.value * Math.abs(matrix.d) };
  });
}

/** Assert the actual photographed bowl's bounds, rather than the removed synthetic front. */
export async function photoBowlBounds(page: Page) {
  const bounds = JSON.parse(readFileSync('tests/fixtures/lab-geometry.json', 'utf8')).bowlVisibleBounds as [number, number, number, number];
  return page.locator('.mixing-bowl').evaluate((svg: SVGSVGElement, [x1, y1, x2, y2]) => {
    const matrix = svg.getScreenCTM()!, start = new DOMPoint(x1, y1).matrixTransform(matrix), end = new DOMPoint(x2, y2).matrixTransform(matrix);
    return { x: start.x, y: start.y, width: end.x - start.x, height: end.y - start.y };
  }, bounds);
}
