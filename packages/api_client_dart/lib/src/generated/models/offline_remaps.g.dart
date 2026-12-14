// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_remaps.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineRemaps _$OfflineRemapsFromJson(
  Map<String, dynamic> json,
) => OfflineRemaps(
  fileNumber: json['fileNumber'] == null
      ? null
      : OfflineRemapNumber.fromJson(json['fileNumber'] as Map<String, dynamic>),
  invoiceNumber: json['invoiceNumber'] == null
      ? null
      : OfflineRemapFinal.fromJson(
          json['invoiceNumber'] as Map<String, dynamic>,
        ),
  publicToken: json['publicToken'] == null
      ? null
      : OfflineRemapToken.fromJson(json['publicToken'] as Map<String, dynamic>),
  receiptNumber: json['receiptNumber'] == null
      ? null
      : OfflineRemapFinal.fromJson(
          json['receiptNumber'] as Map<String, dynamic>,
        ),
  ticketNumber: json['ticketNumber'] == null
      ? null
      : OfflineRemapNumber.fromJson(
          json['ticketNumber'] as Map<String, dynamic>,
        ),
);

Map<String, dynamic> _$OfflineRemapsToJson(OfflineRemaps instance) =>
    <String, dynamic>{
      'fileNumber': ?instance.fileNumber,
      'invoiceNumber': ?instance.invoiceNumber,
      'publicToken': ?instance.publicToken,
      'receiptNumber': ?instance.receiptNumber,
      'ticketNumber': ?instance.ticketNumber,
    };
