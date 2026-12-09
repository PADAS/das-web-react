import Skeleton from '../../../../Skeleton';

import * as subjectsMapActionsStyles from '../styles.module.scss';

const SubjectsMapActionsSkeleton = ({ buttonCount = 3, className = '', ...otherProps }) => <div
  className={`${subjectsMapActionsStyles.subjectsMapActions} ${className}`}
  {...otherProps}
>
  <div className={subjectsMapActionsStyles.buttons}>
    {Array.from({ length: buttonCount }, (_, index) => <Skeleton
      data-testid="subjectsMapActionsSkeleton-button"
      key={index}
      shape="chip"
    />)}
  </div>

  <Skeleton className={subjectsMapActionsStyles.kebabMenu} shape="chip" />
</div>;

export default SubjectsMapActionsSkeleton;
