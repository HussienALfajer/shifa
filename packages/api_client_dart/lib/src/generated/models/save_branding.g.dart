// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_branding.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SaveBranding _$SaveBrandingFromJson(Map<String, dynamic> json) => SaveBranding(
  footer: json['footer'] as String?,
  logo: json['logo'] == null
      ? null
      : PrintLogoRef.fromJson(json['logo'] as Map<String, dynamic>),
  printedName: json['printedName'] as String,
  secondLine: json['secondLine'] as String?,
  showAddress: json['showAddress'] as bool,
  showPhones: json['showPhones'] as bool,
);

Map<String, dynamic> _$SaveBrandingToJson(SaveBranding instance) =>
    <String, dynamic>{
      'footer': instance.footer,
      'logo': instance.logo,
      'printedName': instance.printedName,
      'secondLine': instance.secondLine,
      'showAddress': instance.showAddress,
      'showPhones': instance.showPhones,
    };
