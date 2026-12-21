import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Millisecond } from "@pagopa/ts-commons/lib/units";
import { ViewOutcomeEnum } from "../utils/api/transactions/types";
import CheckoutLoader from "../components/CheckoutLoader";
import PageContainer from "../components/PageContainer";
import { useNpgSdk } from "../hooks/useNpgSdk";
import {
  getSessionItem,
  SessionItems,
  setSessionItem,
} from "../utils/storage/sessionStorage";
import { ErrorReason } from "../models/errorReason";
import {
  getBase64Fragment,
  getFragments,
  getRootPath,
  redirectToClient,
} from "../utils/urlUtilities";
import { getConfigOrThrow } from "../utils/config/config";
import {
  CLIENT_TYPE,
  EcommerceRoutes,
  ROUTE_FRAGMENT,
} from "./models/routeModel";

//
// Returns a fetch wrapped with timeout and retry logic
//
const gdiCheckTimeout = getConfigOrThrow()
  .ECOMMERCE_GDI_CHECK_TIMEOUT as Millisecond;

const GdiCheckPage = () => {
  const navigate = useNavigate();

  // Fragment Parameters
  const { sessionToken, clientId, transactionId, isCheckoutWalletPayment } =
    getFragments(
      ROUTE_FRAGMENT.SESSION_TOKEN,
      ROUTE_FRAGMENT.CLIENT_ID,
      ROUTE_FRAGMENT.TRANSACTION_ID,
      ROUTE_FRAGMENT.IS_CHECKOUT_WALLET_PAYMENT
    );

  const decodedGdiIframeUrl = getBase64Fragment(
    window.location.href,
    ROUTE_FRAGMENT.GDI_IFRAME_URL
  );

  // Outcome Paths
  const outcomePath = `${getRootPath()}${EcommerceRoutes.ESITO}#${
    ROUTE_FRAGMENT.CLIENT_ID
  }=${clientId}&${ROUTE_FRAGMENT.TRANSACTION_ID}=${transactionId}`;
  const navigateToOutcome = () => navigate(outcomePath, { replace: true });

  // The SDK is used only for IO and checkout wallet payments: the other
  // payments complete the GDI check through the iframe and the timeout
  const isSdkRequired =
    clientId === CLIENT_TYPE.IO || isCheckoutWalletPayment === "true";

  // Sdk Callbacks
  const onBuildError = (reason: ErrorReason) => {
    // an unused SDK that fails to load must not turn the payment into a KO
    if (reason === ErrorReason.SDK_LOAD_ERROR && !isSdkRequired) {
      return;
    }
    redirectToClient({
      outcome: ViewOutcomeEnum.GENERIC_ERROR,
      transactionId,
      clientId,
      errorDetails: {
        reason,
        correlationId: getSessionItem(SessionItems.correlationId),
        rptId: getSessionItem(SessionItems.rptId),
      },
    });
  };

  const onPaymentRedirect = (urlredirect: string) => {
    window.location.replace(urlredirect);
  };

  // Npg sdk loading
  const { buildSdk, sdkReady } = useNpgSdk({
    onPaymentComplete: navigateToOutcome,
    onBuildError,
    onPaymentRedirect,
  });

  useEffect(() => {
    if (
      isSdkRequired &&
      sdkReady &&
      decodedGdiIframeUrl &&
      transactionId &&
      sessionToken
    ) {
      setSessionItem(SessionItems.sessionToken, sessionToken);
      setSessionItem(SessionItems.transactionId, transactionId);
      setSessionItem(SessionItems.clientId, clientId);
      buildSdk();
    }
  }, [clientId, sdkReady, decodedGdiIframeUrl, transactionId, sessionToken]);

  // Navigate to outcome on timeout
  useEffect(() => {
    const timeoutId = setTimeout(navigateToOutcome, gdiCheckTimeout);

    return () => {
      clearTimeout(timeoutId);
    };
  }, []);

  return (
    <PageContainer>
      <CheckoutLoader />
      {decodedGdiIframeUrl && (
        <iframe src={decodedGdiIframeUrl} style={{ display: "none" }} />
      )}
    </PageContainer>
  );
};

export default GdiCheckPage;
