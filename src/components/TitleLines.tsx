import { Fragment } from 'react';

/** A title broken into the lines it was written in. */
export function TitleLines({ lines }: { lines: string[] }) {
  return lines.map((line, index) => (
    <Fragment key={line}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ));
}
