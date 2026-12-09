import { Box } from "@mui/material";
import * as E from "fp-ts/Either";
import { pipe } from "fp-ts/function";
import React from "react";
import { useTranslation } from "react-i18next";
import { getConfigOrThrow } from "../../../../utils/config/config";
import {
  getSessionItem,
  removeSessionItem,
  SessionItems,
  setSessionItem,
} from "../../../../utils/storage/sessionStorage";
import { CreateSessionResponse } from "../../../../../generated/definitions/payment-ecommerce-webview-v1/CreateSessionResponse";
import { clearNavigationEvents } from "../../../../utils/eventListeners";
import { FormButtons } from "../../../../components/FormButtons/FormButtons";
import { useNpgSdk } from "../../../../hooks/useNpgSdk";
import { npgSessionsFields } from "../../../../utils/api/methods/paymentMethodHelper";
import {
  ErrorReason,
  getMissingParamsReason,
} from "../../../../models/errorReason";
import { buildCardDataKoUrl } from "../../../../utils/urlUtilities";
import type { FieldId, FieldStatus, FormStatus } from "./types";
import { IdFields } from "./types";
import { IframeCardField } from "./IframeCardField";

const initialFieldStatus: FieldStatus = {
  isValid: undefined,
  errorCode: null,
  errorMessage: null,
};

const initialFieldsState: FormStatus = Object.values(
  IdFields
).reduce<FormStatus>(
  (acc, idField) => ({ ...acc, [idField]: initialFieldStatus }),
  {} as FormStatus
);

// eslint-disable-next-line sonarjs/cognitive-complexity
export default function IframeCardForm() {
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState<CreateSessionResponse>();
  const [activeField, setActiveField] = React.useState<FieldId | undefined>(
    undefined
  );
  const [formStatus, setFormStatus] =
    React.useState<FormStatus>(initialFieldsState);
  const [isAllFieldsLoaded, setIsAllFieldsLoaded] = React.useState(false);

  const buildRef = React.useRef<any>(null);

  const formIsValid = (fieldFormStatus: FormStatus) =>
    Object.values(fieldFormStatus).every((el) => el.isValid);

  const { ECOMMERCE_IO_CARD_DATA_CLIENT_REDIRECT_OUTCOME_PATH } =
    getConfigOrThrow();

  const onError = React.useCallback(
    (reason: string) => {
      // eslint-disable-next-line no-console
      console.log(`executing on error, reason: ${reason}`);
      setLoading(false);
      window.location.replace(
        buildCardDataKoUrl(
          ECOMMERCE_IO_CARD_DATA_CLIENT_REDIRECT_OUTCOME_PATH,
          {
            reason,
            correlationId: getSessionItem(SessionItems.correlationId),
            rptId: getSessionItem(SessionItems.rptId),
          }
        )
      );
    },
    [ECOMMERCE_IO_CARD_DATA_CLIENT_REDIRECT_OUTCOME_PATH]
  );

  const onSuccess = React.useCallback(
    (orderId: string, correlationId: string) => {
      window.location.replace(
        `${ECOMMERCE_IO_CARD_DATA_CLIENT_REDIRECT_OUTCOME_PATH}?outcome=0&orderId=${orderId}&correlationId=${correlationId}`
      );
    },
    [ECOMMERCE_IO_CARD_DATA_CLIENT_REDIRECT_OUTCOME_PATH]
  );

  const onReadyForPayment = React.useCallback(() => {
    clearNavigationEvents();
    const orderId = getSessionItem(SessionItems.orderId);
    const correlationId = getSessionItem(SessionItems.correlationId);
    if (orderId && correlationId) {
      onSuccess(orderId, correlationId);
    } else {
      const reason = getMissingParamsReason([
        [orderId, ErrorReason.MISSING_ORDER_ID],
        [correlationId, ErrorReason.MISSING_CORRELATION_ID],
      ]);
      // eslint-disable-next-line no-console
      console.log(`Order data not valid: ${reason}`);
      onError(reason);
    }
  }, [onError, onSuccess]);

  const onPaymentRedirect = React.useCallback(
    (_: string) => {
      // eslint-disable-next-line no-console
      console.log(
        "Unexpected NPG onPaymentRedirect (REDIRECT_TO_EXTERNAL_DOMAIN) callback received!"
      );
      onError(ErrorReason.SDK_UNEXPECTED_REDIRECT);
    },
    [onError]
  );

  const onBuildError = React.useCallback(
    (reason: ErrorReason) => onError(reason),
    [onError]
  );

  const onChange = React.useCallback((id: FieldId, status: FieldStatus) => {
    if (Object.keys(IdFields).includes(id)) {
      setActiveField(id);
      setFormStatus((fields) => ({
        ...fields,
        [id]: status,
      }));
    }
  }, []);

  const onAllFieldsLoaded = React.useCallback(() => {
    setLoading(false);
    setIsAllFieldsLoaded(true);
  }, []);

  const { sdkReady, sdkError, buildSdk } = useNpgSdk({
    onChange,
    onReadyForPayment,
    onPaymentRedirect,
    onBuildError,
    onAllFieldsLoaded,
  });

  React.useEffect(() => {
    // eslint-disable-next-line functional/no-let
    let mounted = true;
    if (!form) {
      removeSessionItem(SessionItems.orderId);
      removeSessionItem(SessionItems.correlationId);
      setLoading(true);
      void (async () => {
        const res = await npgSessionsFields();
        if (!mounted) {
          return;
        }
        pipe(
          res,
          E.match(onError, (npgSessionFields: CreateSessionResponse) => {
            setSessionItem(SessionItems.orderId, npgSessionFields.orderId);
            setSessionItem(
              SessionItems.correlationId,
              npgSessionFields.correlationId
            );
            setForm(npgSessionFields);
          })
        );
      })();
    }
    return () => {
      mounted = false;
    };
  }, [onError]);

  React.useEffect(() => {
    if (!sdkReady) {
      return;
    }
    if (!form) {
      return;
    }
    if (buildRef.current) {
      return;
    }
    try {
      const instance = buildSdk();
      // eslint-disable-next-line functional/immutable-data
      buildRef.current = instance;
    } catch (e) {
      onBuildError(ErrorReason.SDK_BUILD_ERROR);
    }
  }, [sdkReady, form, buildSdk, onBuildError]);

  // Without the SDK no Build exists to call onBuildError: otherwise the form
  // would wait for `sdkReady` forever.
  React.useEffect(() => {
    if (sdkError) {
      onBuildError(ErrorReason.SDK_LOAD_ERROR);
    }
  }, [sdkError, onBuildError]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (buildRef.current?.confirmData) {
        buildRef.current.confirmData(() => setLoading(true));
      } else {
        onBuildError(ErrorReason.SDK_BUILD_ERROR);
      }
    } catch (_e) {
      onBuildError(ErrorReason.SDK_CONFIRM_ERROR);
    }
  };

  const { t } = useTranslation();

  return (
    <>
      <form id="iframe-card-form" onSubmit={handleSubmit}>
        <Box>
          <Box>
            <IframeCardField
              label={t("inputCardPage.formFields.number")}
              fields={form?.paymentMethodData.form}
              id={"CARD_NUMBER"}
              errorCode={formStatus.CARD_NUMBER?.errorCode}
              errorMessage={formStatus.CARD_NUMBER?.errorMessage}
              isValid={formStatus.CARD_NUMBER?.isValid}
              activeField={activeField}
              isAllFieldsLoaded={isAllFieldsLoaded}
            />
          </Box>
          <Box
            display={"flex"}
            justifyContent={"space-between"}
            sx={{ gap: 2 }}
          >
            <Box sx={{ flex: "1 1 0" }}>
              <IframeCardField
                label={t("inputCardPage.formFields.expirationDate")}
                fields={form?.paymentMethodData.form}
                id={"EXPIRATION_DATE"}
                errorCode={formStatus.EXPIRATION_DATE?.errorCode}
                errorMessage={formStatus.EXPIRATION_DATE?.errorMessage}
                isValid={formStatus.EXPIRATION_DATE?.isValid}
                activeField={activeField}
                isAllFieldsLoaded={isAllFieldsLoaded}
              />
            </Box>
            <Box width="50%">
              <IframeCardField
                label={t("inputCardPage.formFields.cvv")}
                fields={form?.paymentMethodData.form}
                id={"SECURITY_CODE"}
                errorCode={formStatus.SECURITY_CODE?.errorCode}
                errorMessage={formStatus.SECURITY_CODE?.errorMessage}
                isValid={formStatus.SECURITY_CODE?.isValid}
                activeField={activeField}
                isAllFieldsLoaded={isAllFieldsLoaded}
              />
            </Box>
          </Box>
          <Box>
            <IframeCardField
              label={t("inputCardPage.formFields.name")}
              fields={form?.paymentMethodData.form}
              id={"CARDHOLDER_NAME"}
              errorCode={formStatus.CARDHOLDER_NAME?.errorCode}
              errorMessage={formStatus.CARDHOLDER_NAME?.errorMessage}
              isValid={formStatus.CARDHOLDER_NAME?.isValid}
              activeField={activeField}
              isAllFieldsLoaded={isAllFieldsLoaded}
            />
          </Box>
        </Box>
        <FormButtons
          loadingSubmit={loading}
          type="submit"
          submitTitle="paymentNoticePage.formButtons.submit"
          disabledSubmit={loading || !formIsValid(formStatus)}
          handleSubmit={handleSubmit}
          disabledCancel
        />
      </form>
    </>
  );
}
