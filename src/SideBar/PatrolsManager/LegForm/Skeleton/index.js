import FormFieldsSkeleton from '../../../FormFieldsSkeleton';

import * as legFormStyles from '../styles.module.scss';

const LegFormSkeleton = ({ className = '', ...otherProps }) => <div
  className={`${legFormStyles.legForm} ${className}`}
  {...otherProps}
>
  <div className={legFormStyles.section}>
    <FormFieldsSkeleton fieldCount={6} />
  </div>

  <div className={legFormStyles.section}>
    <FormFieldsSkeleton />
  </div>

  <div className={legFormStyles.section}>
    <FormFieldsSkeleton fieldCount={1} />
  </div>
</div>;

export default LegFormSkeleton;
