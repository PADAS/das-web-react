import { memo, useCallback, useEffect, useRef, useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import { Navigate, useLocation } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

import { acceptEula, fetchEula } from '../../ducks/eula';
import { APP_ROUTES } from '../../constants/routes';
import { clearAuth } from '../../ducks/auth';
import { deleteCookie, deleteTemporaryAccessTokenCookie, getTemporaryAccessTokenFromCookies } from '../../utils/auth';
import { fetchSignedInUser } from '../../ducks/user';
import { PRIVACY_NOTICE_URL } from '../../constants';
import { redirectToExternalUrl } from '../../utils/navigation';
import { selectSignedInUser } from '../../selectors/user';
import useNavigate from '../../hooks/useNavigate';

import * as styles from './styles.module.scss';

// Users are notified before the notice takes effect, then for 60 days after.
const PRIVACY_NOTICE_PERIODS = [
  { endDate: new Date(2027, 0, 1), messageKey: 'upcomingMessage' },
  { endDate: new Date(2027, 2, 2), messageKey: 'effectiveMessage' },
];

const deleteEulaCookies = () => {
  deleteCookie('routeAfterEulaAccepted');
  deleteTemporaryAccessTokenCookie();
};

const getRouteAfterEulaAcceptedFromCookies = () => document.cookie
  .split(' ')
  .find((item) => item.startsWith('routeAfterEulaAccepted='))
  ?.replace('routeAfterEulaAccepted=', '')
  .replace('"', '')
  .replace(';', '')
  .replace('/"', '/') ?? null;

const EulaPage = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation('eula');

  const eula = useSelector((state) => state.data.eula);
  const signedInUser = useSelector(selectSignedInUser);

  const acceptanceCheckboxRef = useRef(null);
  const hasCheckedEulaAcceptanceRef = useRef(false);

  const [canceled, setCanceled] = useState(false);
  const [eulaLoadFailureCount, setEulaLoadFailureCount] = useState(0);
  const [formAccepted, setFormAccepted] = useState(false);
  const [formError, setFormError] = useState(false);
  const [isRetryingEulaLoad, setIsRetryingEulaLoad] = useState(false);
  const [pageLoaded, setPageLoaded] = useState(false);
  // Read once, since the page deletes this cookie before it redirects.
  const [rerouteCookieValue] = useState(getRouteAfterEulaAcceptedFromCookies);
  const [rerouteOnSuccess] = useState(location.state?.from ?? APP_ROUTES.ROOT);
  const [submitted, setSubmitted] = useState(false);
  // The admin redirect leaves a short-lived token, read before its cookie goes.
  const [temporaryAccessToken] = useState(getTemporaryAccessTokenFromCookies);

  const adminReferrer = /admin/.test(rerouteCookieValue);
  const hasEulaLoadFailed = eulaLoadFailureCount > 0 && !eula.id;
  const privacyNoticePeriod = PRIVACY_NOTICE_PERIODS.find((period) => new Date() < period.endDate);

  const generateTempAuthHeaderIfNecessary = useCallback(() => temporaryAccessToken ? {
    headers: { 'Authorization': `Bearer ${temporaryAccessToken}` },
  } : null, [temporaryAccessToken]);

  const loadEula = useCallback(() => dispatch(fetchEula(generateTempAuthHeaderIfNecessary())).then(() => {
    setEulaLoadFailureCount(0);

    return true;
  }, () => {
    // The duck already logs the failure.
    setEulaLoadFailureCount((previousEulaLoadFailureCount) => previousEulaLoadFailureCount + 1);

    return false;
  }), [dispatch, generateTempAuthHeaderIfNecessary]);

  const onAcceptToggle = useCallback(() => {
    setFormError(false);
    setFormAccepted(!formAccepted);
  }, [formAccepted]);

  const onCancel = useCallback(() => {
    dispatch(clearAuth());

    setCanceled(true);
  }, [dispatch]);

  const onEulaLoadRetry = async () => {
    if (!isRetryingEulaLoad) {
      setIsRetryingEulaLoad(true);

      if (await loadEula()) {
        acceptanceCheckboxRef.current?.focus();
      }

      setIsRetryingEulaLoad(false);
    }
  };

  const onSubmit = useCallback((event) => {
    event.preventDefault();

    setFormError(false);

    if (formAccepted) {
      dispatch(acceptEula({ accept: true, eula: eula.id, user: signedInUser.id }, generateTempAuthHeaderIfNecessary()))
        .then(() => dispatch(fetchSignedInUser(generateTempAuthHeaderIfNecessary()))
          .catch((error) => {
            navigate({ pathname: APP_ROUTES.LOGIN, search: location.search });

            throw error;
          }))
        .then(() => setSubmitted(true))
        .catch(() => setFormError(true));
    }
  }, [dispatch, eula.id, formAccepted, generateTempAuthHeaderIfNecessary, location.search, navigate, signedInUser.id]);

  useEffect(() => {
    dispatch(fetchSignedInUser(generateTempAuthHeaderIfNecessary()))
      .catch(() => navigate({ pathname: APP_ROUTES.LOGIN, search: location.search }));
    loadEula();
  }, [dispatch, generateTempAuthHeaderIfNecessary, loadEula, location.search, navigate]);

  useEffect(() => {
    if (submitted && rerouteCookieValue) {
      deleteEulaCookies();
      redirectToExternalUrl(rerouteCookieValue);
    }
  }, [rerouteCookieValue, submitted]);

  useEffect(() => {
    if (canceled && adminReferrer && rerouteCookieValue) {
      deleteEulaCookies();
      redirectToExternalUrl(rerouteCookieValue.concat('logout/'));
    }
  }, [adminReferrer, canceled, rerouteCookieValue]);

  useEffect(() => {
    // Checked once: accepting reloads the user, and the submit flow reroutes.
    if (!hasCheckedEulaAcceptanceRef.current && signedInUser.id) {
      hasCheckedEulaAcceptanceRef.current = true;

      // A site that requires no EULA leaves accepted_eula out of the user.
      if (signedInUser.accepted_eula === false) {
        // Updating state from this effect is intended.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPageLoaded(true);
      } else if (rerouteCookieValue) {
        deleteEulaCookies();
        redirectToExternalUrl(rerouteCookieValue);
      } else {
        navigate(location.state?.from ?? APP_ROUTES.ROOT, { replace: true });
      }
    }
  }, [location.state, navigate, rerouteCookieValue, signedInUser]);

  useEffect(() => deleteEulaCookies, []);

  return !!pageLoaded && <div className={styles.wrapper}>
    <Modal.Dialog>
      <Modal.Header>
        <Modal.Title>{t('modalTitle')}</Modal.Title>
      </Modal.Header>

      <Form onSubmit={onSubmit}>
        <Modal.Body>
          <p>
            {t('modalBody.eulaLink.0')}
            <a href={eula.eula_url} rel="noopener noreferrer" target="_blank">
              {t('modalBody.eulaLink.1')}
            </a>
            {t('modalBody.eulaLink.2')}
          </p>

          <label htmlFor="eula-acceptance-check">
            <input
              checked={formAccepted}
              id="eula-acceptance-check"
              onChange={onAcceptToggle}
              ref={acceptanceCheckboxRef}
              type="checkbox"
            />

            <strong className={styles.agreementText}>{t('modalBody.acceptanceCheckboxLabel')}</strong>
          </label>

          {!!privacyNoticePeriod && <p className={styles.privacyNotice}>
            <Trans
              components={{
                privacyNoticeLink: <a href={PRIVACY_NOTICE_URL} rel="noopener noreferrer" target="_blank" />,
              }}
              i18nKey={`modalBody.privacyNotice.${privacyNoticePeriod.messageKey}`}
              t={t}
            />
          </p>}
        </Modal.Body>

        <Modal.Footer>
          <Button onClick={onCancel} variant="secondary">{t('modalFooter.cancelButton')}</Button>

          <Button disabled={!eula.id || !formAccepted} type="submit" variant="primary">
            {t('modalFooter.acceptButton')}
          </Button>

          {hasEulaLoadFailed && <Alert className={styles.error} variant="danger">
            {/* Remounting announces each failure to screen readers. */}
            <span key={eulaLoadFailureCount}>{t('modalFooter.loadErrorAlertMessage')}</span>

            <button
              aria-disabled={isRetryingEulaLoad}
              className={styles.retryButton}
              onClick={onEulaLoadRetry}
              type="button"
            >
              {t('modalFooter.loadRetryButtonLabel')}
            </button>
          </Alert>}

          {formError && <Alert className={styles.error} variant="danger">{t('modalFooter.errorAlertMessage')}</Alert>}
        </Modal.Footer>
      </Form>
    </Modal.Dialog>

    {submitted && !rerouteCookieValue && <Navigate to={rerouteOnSuccess} />}

    {canceled && !adminReferrer && <Navigate to={APP_ROUTES.LOGIN} />}
  </div>;
};

export default memo(EulaPage);