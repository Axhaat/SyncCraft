import { Injectable } from '@angular/core';
import { TextOperation } from '../models/operation.model';

@Injectable({
  providedIn: 'root'
})
export class OtService {

  /**
   * Applies an operation onto an in-memory text string.
   */
  public applyOperation(content: string, op: TextOperation): string {
    if (!content) content = '';
    const pos = Math.min(Math.max(0, op.position), content.length);

    if (op.opType === 'INSERT') {
      const text = op.text || '';
      return content.substring(0, pos) + text + content.substring(pos);
    } else if (op.opType === 'DELETE') {
      const len = op.text ? op.text.length : 1;
      const endPos = Math.min(pos + len, content.length);
      return content.substring(0, pos) + content.substring(endPos);
    }
    return content;
  }

  /**
   * Client-side OT transform function: transforms local unacknowledged op against incoming server op.
   */
  public transform(opA: TextOperation, opB: TextOperation): TextOperation {
    const res: TextOperation = { ...opA };
    const posA = opA.position;
    const posB = opB.position;
    const textA = opA.text || '';
    const textB = opB.text || '';
    const lenA = textA.length;
    const lenB = textB.length;

    const isInsertA = opA.opType === 'INSERT';
    const isInsertB = opB.opType === 'INSERT';

    if (isInsertA && isInsertB) {
      if (posA < posB || (posA === posB && opA.userId <= (opB.userId || ''))) {
        res.position = posA;
      } else {
        res.position = posA + lenB;
      }
    } else if (isInsertA && !isInsertB) {
      if (posA <= posB) {
        res.position = posA;
      } else if (posA > posB + lenB) {
        res.position = posA - lenB;
      } else {
        res.position = posB;
      }
    } else if (!isInsertA && isInsertB) {
      if (posA < posB) {
        res.position = posA;
      } else {
        res.position = posA + lenB;
      }
    } else {
      if (posA + lenA <= posB) {
        res.position = posA;
      } else if (posA >= posB + lenB) {
        res.position = posA - lenB;
      } else {
        if (posA < posB) {
          res.position = posA;
          const remainingLen = Math.max(0, posB - posA);
          res.text = textA.substring(0, Math.min(lenA, remainingLen));
        } else {
          const offset = (posA + lenA) - (posB + lenB);
          if (offset > 0) {
            res.position = posB;
            res.text = textA.substring(Math.max(0, lenA - offset));
          } else {
            res.position = posB;
            res.text = '';
          }
        }
      }
    }
    return res;
  }
}
