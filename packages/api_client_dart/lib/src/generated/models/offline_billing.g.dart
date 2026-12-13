// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_billing.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineBilling _$OfflineBillingFromJson(Map<String, dynamic> json) =>
    OfflineBilling(
      context: BillingContext.fromJson(json['context'] as Map<String, dynamic>),
      counters: OfflineBillingCounters.fromJson(
        json['counters'] as Map<String, dynamic>,
      ),
      drawerCash: (json['drawerCash'] as List<dynamic>)
          .map((e) => Money.fromJson(e as Map<String, dynamic>))
          .toList(),
      openInvoices: (json['openInvoices'] as List<dynamic>)
          .map((e) => Invoice.fromJson(e as Map<String, dynamic>))
          .toList(),
      patientCredit: (json['patientCredit'] as List<dynamic>)
          .map((e) => OfflinePatientCredit.fromJson(e as Map<String, dynamic>))
          .toList(),
      rates: OfflineRates.fromJson(json['rates'] as Map<String, dynamic>),
      services: (json['services'] as List<dynamic>)
          .map((e) => BranchService.fromJson(e as Map<String, dynamic>))
          .toList(),
      session: json['session'] == null
          ? null
          : OfflineSession.fromJson(json['session'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$OfflineBillingToJson(OfflineBilling instance) =>
    <String, dynamic>{
      'context': instance.context,
      'counters': instance.counters,
      'drawerCash': instance.drawerCash,
      'openInvoices': instance.openInvoices,
      'patientCredit': instance.patientCredit,
      'rates': instance.rates,
      'services': instance.services,
      'session': instance.session,
    };
