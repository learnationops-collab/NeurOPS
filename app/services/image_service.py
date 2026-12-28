
class ImageService:
    @staticmethod
    def generate_client_card(data):
        """
        Generates a premium 'Client Card' image for Discord notifications.
        Delegated to ReportImageService.
        """
        from app.services.report_image_service import ReportImageService
        return ReportImageService.generate_client_card(data)

    @staticmethod
    def generate_setter_report_card(data):
        """
        Delegated to ReportImageService.
        """
        from app.services.report_image_service import ReportImageService
        return ReportImageService.generate_setter_report_card(data)

    @staticmethod
    def generate_setter_report_v2_card(data):
        """
        Delegated to ReportImageService.
        """
        from app.services.report_image_service import ReportImageService
        return ReportImageService.generate_setter_report_v2_card(data)

    @staticmethod
    def generate_closer_report_card(data):
        """
        Delegated to ReportImageService.
        """
        from app.services.report_image_service import ReportImageService
        return ReportImageService.generate_closer_report_card(data)

    @staticmethod
    def generate_triage_report_card(data):
        """
        Delegated to ReportImageService.
        """
        from app.services.report_image_service import ReportImageService
        return ReportImageService.generate_triage_report_card(data)
